"""FastAPI Core Assurance API + Google ADK Multi-Agent Backend for Aegis CAAT.

Listens on PORT (defaulting to 8080 for Cloud Run), serves all /api/v1/* endpoints,
enforces ABAC & Separation of Duties, and mounts the built React SPA when present.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .agents.assessor_bot import run_assessor_ai_audit
from .agents.delivery_copilot import run_delivery_copilot
from .agents.guardrails import ClassificationHygieneError, check_classification_hygiene
from .agents.sro_advisor import run_sro_advisor
from .config import (
    FRONTEND_DIST_DIR,
    GCP_LOCATION,
    GCP_PROJECT,
    USE_VERTEX_AI,
    VERTEX_FLASH_MODEL,
)
from .database import repo, utc_now
from .doc_pipeline import ingest_uploaded_document
from .models import (
    AssessorControlVerdictRequest,
    AssessorReviewUpdateRequest,
    CapabilityProfile,
    ChatRequest,
    CreateOrSignRbcRequest,
    CreateSystemRequest,
    DelegateControlRequest,
    DispatchReviewRequest,
    PatchControlRequest,
    PatchProfileRequest,
    PoamCase,
    ProfileField,
    RemediationTask,
    SignSoaRequest,
    StatementOfAssurance,
    SystemRecord,
    UpdateTaskStatusRequest,
    UpdateTriageRequest,
    UploadDocumentRequest,
    UserPersona,
)
from .oscal import compile_oscal_assessment_results, validate_oscal_strict
from .scoring import compute_portfolio_dashboard
from .seed_data import (
    ASSURANCE_DOMAINS,
    CONTROLS,
    CONTROLS_BY_ID,
    POLICY_EXCERPTS,
    SBD_PRINCIPLES,
    SCOPING_TAGS,
    TLB_BY_CODE,
    TLB_CATALOG,
    default_tlb_for_branch,
)

app = FastAPI(
    title="Aegis CAAT — UK Defence Continuous Cyber Assurance & Risk API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_persona(x_aegis_persona: Optional[str] = Header(default="usr-vance")) -> UserPersona:
    return repo.get_user(x_aegis_persona or "usr-vance")


def _require_system_access(system_id: str, persona: UserPersona) -> SystemRecord:
    sys_obj = repo.get_system(system_id)
    if not sys_obj:
        raise HTTPException(status_code=404, detail=f"System '{system_id}' not found.")
    allowed = {s.id for s in repo.filter_systems_for_persona(persona)}
    if sys_obj.id not in allowed:
        raise HTTPException(
            status_code=403,
            detail=f"ABAC Access Denied: {persona.display_name} lacks compartment/branch clearance for {sys_obj.code}.",
        )
    return sys_obj


def _enforce_can_edit_delivery_data(persona: UserPersona, control_delegated_to: Optional[str] = None) -> None:
    """Strict Separation of Duties: 1LA/2LA Assessors & SROs cannot mutate Delivery Team attestations."""
    if persona.role in ("ASSESSOR_1LA", "AUDITOR_2LA", "SRO"):
        raise HTTPException(
            status_code=403,
            detail=(
                f"Separation of Duties Violation: Role '{persona.role}' is read-only on Delivery Team attestations. "
                "Use the Assessor Workbench or SRO Sign-Off controls instead."
            ),
        )
    if persona.role == "SME" and control_delegated_to and control_delegated_to != persona.id:
        raise HTTPException(
            status_code=403,
            detail="SME Contributors may only edit controls explicitly delegated to them.",
        )


def _enforce_assessor_role(persona: UserPersona) -> None:
    if persona.role not in ("ASSESSOR_1LA", "AUDITOR_2LA", "ADMIN"):
        raise HTTPException(
            status_code=403,
            detail=f"Assessor Authority Required: Role '{persona.role}' cannot issue 1LA/2LA verdicts or dispatch packs.",
        )


def _enforce_sro_role(persona: UserPersona) -> None:
    if persona.role not in ("SRO", "ADMIN"):
        raise HTTPException(
            status_code=403,
            detail=f"SRO Authority Required: Role '{persona.role}' cannot sign Statements of Assurance or Risk Balance Cases.",
        )


@app.exception_handler(ClassificationHygieneError)
async def classification_hygiene_handler(_, exc: ClassificationHygieneError):
    return JSONResponse(status_code=422, content={"detail": str(exc), "code": "CLASSIFICATION_HYGIENE_BLOCK"})


# -----------------------------------------------------------------------------
# Health, Metadata & Seed Reset
# -----------------------------------------------------------------------------
@app.get("/api/v1/health")
def health():
    return {
        "ok": True,
        "service": "aegis-caat",
        "classification_tier": "OFFICIAL-SENSITIVE",
        "gcp_project": GCP_PROJECT,
        "gcp_location": GCP_LOCATION,
        "vertex_ai_enabled": USE_VERTEX_AI,
        "vertex_model": VERTEX_FLASH_MODEL,
        "audit_chain_valid": repo.verify_audit_chain(),
    }


@app.get("/api/v1/bootstrap")
def bootstrap(persona: UserPersona = Depends(get_persona)):
    users = repo.list_users()
    programmes = repo.list_programmes()
    systems = repo.filter_systems_for_persona(persona)
    delegated_to_me = []
    for s in systems:
        resps = repo.get_responses_for_system(s.id)
        for cid, r in resps.items():
            if r.delegated_to_user_id == persona.id:
                ctrl = CONTROLS_BY_ID.get(cid)
                delegated_to_me.append(
                    {
                        "system_id": s.id,
                        "system_name": s.name,
                        "control_id": cid,
                        "control_title": ctrl.title if ctrl else cid,
                        "due_at": r.delegation_due_at,
                        "note": r.delegation_note,
                        "claim_status": r.claim_status,
                    }
                )
    open_remediation_tasks = [
        t.model_dump()
        for t in repo.list_dispatched_tasks()
        if t.party == "PROJECT_LEAD"
        and t.status in ("OPEN", "IN_PROGRESS")
        and any(s.id == t.system_id for s in systems)
    ]
    return {
        "active_persona": persona.model_dump(),
        "users": [u.model_dump() for u in users],
        "programmes": [p.model_dump() for p in programmes],
        "scoping_tags": [t.model_dump() for t in SCOPING_TAGS],
        "assurance_domains": [d.model_dump() for d in ASSURANCE_DOMAINS],
        "sbd_principles": [p.model_dump() for p in SBD_PRINCIPLES],
        "tlb_catalog": TLB_CATALOG,
        "policy_excerpts": [p.model_dump() for p in POLICY_EXCERPTS],
        "my_delegations": delegated_to_me,
        "my_remediation_tasks": open_remediation_tasks,
    }


@app.post("/api/v1/admin/reset-seed")
def reset_seed(persona: UserPersona = Depends(get_persona)):
    repo.reset_seed()
    return {"ok": True, "message": "Deterministic UK MOD seed state restored."}


# -----------------------------------------------------------------------------
# Portfolio Executive Dashboard (ABAC + Dashboard-Local Filters)
# -----------------------------------------------------------------------------
@app.get("/api/v1/portfolio/dashboard")
def get_portfolio_dashboard(
    branch: Optional[str] = Query(default=None),
    tlb_code: Optional[str] = Query(default=None),
    programme_id: Optional[str] = Query(default=None),
    lifecycle_stage: Optional[str] = Query(default=None),
    blindspot_only: bool = Query(default=False),
    q: Optional[str] = Query(default=None),
    persona: UserPersona = Depends(get_persona),
):
    systems = repo.filter_systems_for_persona(persona)
    if branch and branch != "ALL":
        systems = [s for s in systems if s.branch == branch]
    if tlb_code and tlb_code != "ALL":
        systems = [s for s in systems if s.tlb_code == tlb_code]
    if programme_id and programme_id != "ALL":
        systems = [s for s in systems if s.programme_id == programme_id]
    if lifecycle_stage and lifecycle_stage != "ALL":
        systems = [s for s in systems if s.lifecycle_stage == lifecycle_stage]
    if q:
        ql = q.lower().strip()
        systems = [
            s for s in systems
            if ql in s.name.lower() or ql in s.code.lower() or ql in s.id.lower() or ql in s.description.lower()
        ]

    progs = {p.id: p for p in repo.list_programmes()}
    users = {u.id: u for u in repo.list_users()}
    payload = compute_portfolio_dashboard(
        persona=persona,
        systems=systems,
        programmes=progs,
        users=users,
        controls=CONTROLS,
        domains=ASSURANCE_DOMAINS,
        sbd_defs=SBD_PRINCIPLES,
        responses_by_system=repo.get_all_responses_by_system(),
        docs_by_system=repo.get_all_documents_by_parent(),
        alerts=repo.list_telemetry(),
        poams=repo.list_poams(),
        tasks=repo.list_dispatched_tasks(),
        soas_by_system=repo.get_soas_by_system(),
        audit_trail=repo.list_audit_trail(30),
    )

    if blindspot_only:
        payload.systems = [s for s in payload.systems if s.metrics.is_blindspot]
        payload.total_systems = len(payload.systems)

    return payload.model_dump()


# -----------------------------------------------------------------------------
# Systems, Multi-System Programme Inheritance & Smart Triage
# -----------------------------------------------------------------------------
@app.post("/api/v1/systems")
def create_system(req: CreateSystemRequest, persona: UserPersona = Depends(get_persona)):
    _enforce_can_edit_delivery_data(persona)
    check_classification_hygiene(f"{req.name} {req.description} {req.architecture_notes}")

    now_s = utc_now()
    sys_id = f"SYS-{req.branch}-{uuid.uuid4().hex[:4].upper()}"
    code = f"CAP-MOD-2026-{uuid.uuid4().hex[:3].upper()}"

    tags = list(dict.fromkeys(req.scoping_tags))
    if req.programme_id == "PRG-MODCLOUD" and "MOD_CLOUD_OS" not in tags:
        tags.append("MOD_CLOUD_OS")

    sro_id = req.sro_user_id or ("usr-sro-land" if req.branch in ("ARMY", "CYBER") else "usr-sro-maritime")
    profile = CapabilityProfile(
        capability_name=ProfileField(value=req.name, provenance="confirmed", updated_at=now_s),
        operational_purpose=ProfileField(
            value=req.description or req.architecture_notes[:240],
            provenance="confirmed" if req.description else ("auto-drafted" if req.architecture_notes else "empty"),
            updated_at=now_s,
            source_note="Initial registration" if req.description else "Drafted from registration notes",
        ),
        data_classification=ProfileField(
            value=f"OFFICIAL-SENSITIVE // {', '.join(req.compartment_tags)}",
            provenance="confirmed",
            updated_at=now_s,
        ),
    )
    if req.tlb_code and req.tlb_code in TLB_BY_CODE:
        resolved_tlb_code = req.tlb_code
        resolved_tlb_name = TLB_BY_CODE[req.tlb_code]["tlb_name"]
    else:
        resolved_tlb_code, resolved_tlb_name = default_tlb_for_branch(req.branch, req.is_joint)

    sys_rec = SystemRecord(
        id=sys_id,
        code=code,
        programme_id=req.programme_id,
        name=req.name.strip(),
        branch=req.branch,
        tlb_code=resolved_tlb_code,  # type: ignore[arg-type]
        tlb_name=resolved_tlb_name,
        is_joint=req.is_joint,
        lifecycle_stage="DRAFTING",
        sro_user_id=sro_id,
        delivery_lead_user_id=persona.id,
        classification_tier="OFFICIAL-SENSITIVE",
        compartment_tags=req.compartment_tags or ["UK-OFFICIAL"],
        scoping_tags=tags,
        active_critical_cves=0,
        description=req.description.strip(),
        profile=profile,
        last_architecture_change_at=now_s,
        last_telemetry_sync_at=now_s,
        created_at=now_s,
        updated_at=now_s,
    )
    repo.save_system(sys_rec)
    repo.recompute_scoping_for_system(sys_rec)
    metrics = repo.compute_metrics_for_system(sys_rec)
    repo.append_audit(
        actor=persona,
        system_id=sys_rec.id,
        system_name=sys_rec.name,
        action_type="SYSTEM_REGISTERED",
        rationale=(
            f"Registered {sys_rec.name} ({sys_rec.code}) under {req.programme_id or 'Standalone'}: "
            f"{metrics.inherited_verified_count} inherited controls, {metrics.auto_na_count} Auto-N/A, {metrics.applicable_count} scoped."
        ),
        payload={"programme_id": req.programme_id, "scoping_tags": tags},
    )
    return {"system": sys_rec.model_dump(), "metrics": metrics.model_dump()}


@app.get("/api/v1/systems/{system_id}")
def get_system_detail(system_id: str, persona: UserPersona = Depends(get_persona)):
    sys_obj = _require_system_access(system_id, persona)
    prog = repo.get_programme(sys_obj.programme_id) if sys_obj.programme_id else None
    metrics = repo.compute_metrics_for_system(sys_obj)
    resps = repo.get_responses_for_system(sys_obj.id)
    docs = repo.list_documents(sys_obj.id, sys_obj.programme_id)
    alerts = repo.list_telemetry(sys_obj.id)
    poams = repo.list_poams(sys_obj.id)
    snapshots = repo.list_snapshots(sys_obj.id)
    reviews = repo.list_reviews(sys_obj.id)
    dispatched_tasks = repo.list_dispatched_tasks(sys_obj.id)
    soa = repo.get_soas_by_system().get(sys_obj.id)
    users = {u.id: u for u in repo.list_users()}

    return {
        "system": sys_obj.model_dump(),
        "programme": prog.model_dump() if prog else None,
        "sro_name": users[sys_obj.sro_user_id].display_name if sys_obj.sro_user_id in users else sys_obj.sro_user_id,
        "delivery_lead_name": users[sys_obj.delivery_lead_user_id].display_name
        if sys_obj.delivery_lead_user_id in users
        else sys_obj.delivery_lead_user_id,
        "metrics": metrics.model_dump(),
        "controls": [c.model_dump() for c in CONTROLS],
        "responses": {cid: r.model_dump() for cid, r in resps.items()},
        "documents": [d.model_dump() for d in docs],
        "telemetry_alerts": [a.model_dump() for a in alerts],
        "poam_cases": [p.model_dump() for p in poams],
        "snapshots": [s.model_dump() for s in snapshots],
        "reviews": [r.model_dump() for r in reviews],
        "remediation_tasks": [t.model_dump() for t in dispatched_tasks],
        "soa": soa.model_dump() if soa else None,
    }


@app.patch("/api/v1/systems/{system_id}/triage")
def update_system_triage(
    system_id: str,
    req: UpdateTriageRequest,
    persona: UserPersona = Depends(get_persona),
):
    sys_obj = _require_system_access(system_id, persona)
    _enforce_can_edit_delivery_data(persona)

    tags_changed = set(req.scoping_tags) != set(sys_obj.scoping_tags) or req.programme_id != sys_obj.programme_id
    sys_obj.scoping_tags = list(dict.fromkeys(req.scoping_tags))
    sys_obj.programme_id = req.programme_id
    if tags_changed:
        # Triggers Architecture-Drift Staleness check on older HLDs/ITHCs!
        sys_obj.last_architecture_change_at = utc_now()
    repo.save_system(sys_obj)
    repo.recompute_scoping_for_system(sys_obj)
    metrics = repo.compute_metrics_for_system(sys_obj)
    repo.append_audit(
        actor=persona,
        system_id=sys_obj.id,
        system_name=sys_obj.name,
        action_type="SMART_TRIAGE_UPDATED",
        rationale=f"Updated scoping tags ({', '.join(sys_obj.scoping_tags)}) and programme ({sys_obj.programme_id or 'None'}). Stale docs now: {metrics.stale_docs_count}.",
        payload={"scoping_tags": sys_obj.scoping_tags, "programme_id": sys_obj.programme_id},
    )
    return {"system": sys_obj.model_dump(), "metrics": metrics.model_dump()}


@app.patch("/api/v1/systems/{system_id}/profile")
def patch_system_profile(
    system_id: str,
    req: PatchProfileRequest,
    persona: UserPersona = Depends(get_persona),
):
    sys_obj = _require_system_access(system_id, persona)
    _enforce_can_edit_delivery_data(persona)
    now_s = utc_now()
    for p in req.patches:
        check_classification_hygiene(p.value)
        if not hasattr(sys_obj.profile, p.field_key):
            raise HTTPException(status_code=400, detail=f"Unknown profile field '{p.field_key}'.")
        cur: ProfileField = getattr(sys_obj.profile, p.field_key)
        if cur.provenance == "confirmed" and p.provenance == "auto-drafted" and not p.explicit_override:
            raise HTTPException(
                status_code=409,
                detail=f"Provenance Guard: Field '{p.field_key}' is confirmed and cannot be silently overwritten by an AI auto-draft.",
            )
        setattr(
            sys_obj.profile,
            p.field_key,
            ProfileField(
                value=p.value,
                provenance=p.provenance,
                updated_at=now_s,
                source_note=p.source_note or cur.source_note,
            ),
        )
    repo.save_system(sys_obj)
    return {"profile": sys_obj.profile.model_dump()}


@app.post("/api/v1/systems/{system_id}/profile/confirm-all")
def confirm_all_drafted(system_id: str, persona: UserPersona = Depends(get_persona)):
    sys_obj = _require_system_access(system_id, persona)
    _enforce_can_edit_delivery_data(persona)
    now_s = utc_now()
    confirmed_fields = 0
    for field_name in sys_obj.profile.model_fields:
        pf: ProfileField = getattr(sys_obj.profile, field_name)
        if pf.provenance == "auto-drafted":
            pf.provenance = "confirmed"
            pf.updated_at = now_s
            confirmed_fields += 1
    repo.save_system(sys_obj)

    confirmed_controls = 0
    resps = repo.get_responses_for_system(sys_obj.id)
    changed = []
    for r in resps.values():
        if r.provenance == "auto-drafted":
            r.provenance = "confirmed"
            r.updated_by = persona.display_name
            changed.append(r)
            confirmed_controls += 1
    if changed:
        repo.save_responses_bulk(changed)
    return {
        "confirmed_fields": confirmed_fields,
        "confirmed_controls": confirmed_controls,
        "metrics": repo.compute_metrics_for_system(sys_obj).model_dump(),
    }


@app.patch("/api/v1/systems/{system_id}/controls/{control_id}")
def patch_control_response(
    system_id: str,
    control_id: str,
    req: PatchControlRequest,
    persona: UserPersona = Depends(get_persona),
):
    sys_obj = _require_system_access(system_id, persona)
    resps = repo.get_responses_for_system(sys_obj.id)
    cur = resps.get(control_id)
    if not cur:
        raise HTTPException(status_code=404, detail=f"Control '{control_id}' not found.")
    _enforce_can_edit_delivery_data(persona, cur.delegated_to_user_id)

    if req.answer_text is not None:
        check_classification_hygiene(req.answer_text)
    if req.local_working_note is not None:
        check_classification_hygiene(req.local_working_note)

    if cur.provenance == "confirmed" and req.provenance == "auto-drafted" and not req.explicit_override:
        raise HTTPException(
            status_code=409,
            detail=f"Provenance Guard: Control '{control_id}' is human-confirmed and cannot be overwritten by an AI auto-draft.",
        )

    if req.claim_status is not None:
        cur.claim_status = req.claim_status
    if req.answer_text is not None:
        cur.answer_text = req.answer_text
    if req.provenance is not None:
        cur.provenance = req.provenance
    elif req.answer_text is not None or req.claim_status is not None:
        cur.provenance = "confirmed"
    if req.source_note is not None:
        cur.source_note = req.source_note
    if req.local_working_note is not None:
        cur.local_working_note = req.local_working_note
    if req.evidence_doc_ids is not None:
        cur.evidence_doc_ids = req.evidence_doc_ids
    cur.updated_by = persona.display_name
    repo.save_response(cur)
    return {
        "response": cur.model_dump(),
        "metrics": repo.compute_metrics_for_system(sys_obj).model_dump(),
    }


@app.post("/api/v1/systems/{system_id}/controls/{control_id}/delegate")
def delegate_control(
    system_id: str,
    control_id: str,
    req: DelegateControlRequest,
    persona: UserPersona = Depends(get_persona),
):
    sys_obj = _require_system_access(system_id, persona)
    _enforce_can_edit_delivery_data(persona)
    resps = repo.get_responses_for_system(sys_obj.id)
    cur = resps.get(control_id)
    if not cur:
        raise HTTPException(status_code=404, detail=f"Control '{control_id}' not found.")
    cur.delegated_to_user_id = req.delegated_to_user_id
    cur.delegation_due_at = req.delegation_due_at
    cur.delegation_note = req.delegation_note
    repo.save_response(cur)
    return {"response": cur.model_dump()}


# -----------------------------------------------------------------------------
# Evidence Document Upload, Gap Scoring & Staleness
# -----------------------------------------------------------------------------
@app.post("/api/v1/systems/{system_id}/documents")
def upload_document(
    system_id: str,
    req: UploadDocumentRequest,
    persona: UserPersona = Depends(get_persona),
):
    sys_obj = _require_system_access(system_id, persona)
    _enforce_can_edit_delivery_data(persona)
    if req.content_text:
        check_classification_hygiene(req.content_text)

    doc = ingest_uploaded_document(
        system=sys_obj,
        doc_type=req.doc_type,
        title=req.title,
        version=req.version,
        filename=req.filename,
        mime_type=req.mime_type,
        uploaded_by=persona.display_name,
        issued_at=req.issued_at,
        expires_at=req.expires_at,
        content_text=req.content_text,
        content_base64=req.content_base64,
        controls=CONTROLS,
        responses=repo.get_responses_for_system(sys_obj.id),
        alerts=repo.list_telemetry(sys_obj.id),
    )
    repo.save_document(doc)
    repo.append_audit(
        actor=persona,
        system_id=sys_obj.id,
        system_name=sys_obj.name,
        action_type="DOCUMENT_UPLOADED_AND_SCORED",
        rationale=(
            f"Indexed {doc.filename} ({doc.doc_type} v{doc.version}) — "
            f"Freshness: {doc.freshness_status}, Evidence Score: {doc.gap_score}%, Findings: {len(doc.gap_findings)}."
        ),
        payload={"document_id": doc.id, "sha256": doc.sha256, "gap_score": doc.gap_score},
    )
    return {
        "document": doc.model_dump(),
        "metrics": repo.compute_metrics_for_system(sys_obj).model_dump(),
    }


@app.delete("/api/v1/systems/{system_id}/documents/{doc_id}")
def remove_document(system_id: str, doc_id: str, persona: UserPersona = Depends(get_persona)):
    sys_obj = _require_system_access(system_id, persona)
    _enforce_can_edit_delivery_data(persona)
    ok = repo.delete_document(doc_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Document not found.")
    return {"ok": True, "metrics": repo.compute_metrics_for_system(sys_obj).model_dump()}


# -----------------------------------------------------------------------------
# Immutable Submission Snapshots -> Automated Assessor AI Pre-Audit
# -----------------------------------------------------------------------------
@app.post("/api/v1/systems/{system_id}/submissions")
async def submit_system_snapshot(system_id: str, persona: UserPersona = Depends(get_persona)):
    sys_obj = _require_system_access(system_id, persona)
    _enforce_can_edit_delivery_data(persona)

    snapshot = repo.create_submission_snapshot(sys_obj, persona)
    assessor_user = repo.get_user("usr-jenkins")
    review = await run_assessor_ai_audit(
        repo=repo, system=sys_obj, snapshot=snapshot, assessor=assessor_user
    )
    return {
        "snapshot": snapshot.model_dump(),
        "review": review.model_dump(),
        "metrics": repo.compute_metrics_for_system(sys_obj).model_dump(),
    }


# -----------------------------------------------------------------------------
# Assessor (1LA/2LA) Workbench, Control Verdicts & 1-Click Dispatch
# -----------------------------------------------------------------------------
@app.get("/api/v1/assessor/queue")
def get_assessor_queue(persona: UserPersona = Depends(get_persona)):
    systems = {s.id: s for s in repo.filter_systems_for_persona(persona)}
    reviews = [r for r in repo.list_reviews() if r.system_id in systems]
    snapshots = {s.id: s for s in repo.list_snapshots()}
    items = []
    for rev in reviews:
        sys_obj = systems[rev.system_id]
        metrics = repo.compute_metrics_for_system(sys_obj)
        items.append(
            {
                "review": rev.model_dump(),
                "snapshot": snapshots.get(rev.snapshot_id).model_dump() if rev.snapshot_id in snapshots else None,
                "system": sys_obj.model_dump(),
                "metrics": metrics.model_dump(),
                "telemetry_alerts": [a.model_dump() for a in repo.list_telemetry(sys_obj.id)],
                "documents": [d.model_dump() for d in repo.list_documents(sys_obj.id, sys_obj.programme_id)],
            }
        )
    # Sort undispatched & critical first
    risk_rank = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    items.sort(
        key=lambda x: (
            1 if x["review"]["dispatched_at"] else 0,
            risk_rank.get(x["review"]["overall_risk_rating"], 9),
        )
    )
    return {"queue": items}


@app.post("/api/v1/assessor/systems/{system_id}/run-ai-audit")
async def trigger_assessor_ai_audit(system_id: str, persona: UserPersona = Depends(get_persona)):
    _enforce_assessor_role(persona)
    sys_obj = _require_system_access(system_id, persona)
    snaps = repo.list_snapshots(sys_obj.id)
    snap = snaps[0] if snaps else repo.create_submission_snapshot(sys_obj, persona)
    review = await run_assessor_ai_audit(repo=repo, system=sys_obj, snapshot=snap, assessor=persona)
    return {"review": review.model_dump(), "snapshot": snap.model_dump()}


@app.patch("/api/v1/assessor/reviews/{review_id}")
def update_assessor_review(
    review_id: str,
    req: AssessorReviewUpdateRequest,
    persona: UserPersona = Depends(get_persona),
):
    _enforce_assessor_role(persona)
    rev = repo.get_review(review_id)
    if not rev:
        raise HTTPException(status_code=404, detail="Assessor review not found.")
    if req.assessor_decision:
        rev.assessor_decision = req.assessor_decision
    if req.executive_summary is not None:
        check_classification_hygiene(req.executive_summary)
        rev.executive_summary = req.executive_summary
    if req.remediation_brief_md is not None:
        check_classification_hygiene(req.remediation_brief_md)
        rev.remediation_brief_md = req.remediation_brief_md
    if req.add_task:
        now_s = utc_now()
        rev.tasks.append(
            RemediationTask(
                id=f"TSK-{uuid.uuid4().hex[:6].upper()}",
                review_id=rev.id,
                system_id=rev.system_id,
                party=req.add_task.get("party", "PROJECT_LEAD"),
                priority=req.add_task.get("priority", "PRE_GATE"),
                title=req.add_task["title"],
                action_detail=req.add_task.get("action_detail", ""),
                control_id=req.add_task.get("control_id"),
                status="OPEN",
                due_at=(datetime.now(timezone.utc) + timedelta(days=10)).strftime("%Y-%m-%dT%H:%M:%SZ"),
                source_type="assessor-custom",
                created_at=now_s,
                updated_at=now_s,
            )
        )
    rev.assessor_user_id = persona.id
    rev.assessor_name = persona.display_name
    repo.save_review(rev)
    return {"review": rev.model_dump()}


@app.post("/api/v1/assessor/reviews/{review_id}/dispatch")
def dispatch_assessor_pack(
    review_id: str,
    req: DispatchReviewRequest,
    persona: UserPersona = Depends(get_persona),
):
    """Human-Gated 1-Click Dispatch: pushes tasks to Project Lead workspace & sends Email/Teams brief."""
    _enforce_assessor_role(persona)
    rev = repo.get_review(review_id)
    if not rev:
        raise HTTPException(status_code=404, detail="Assessor review not found.")
    sys_obj = _require_system_access(rev.system_id, persona)

    now_s = utc_now()
    rev.assessor_decision = req.assessor_decision
    if req.remediation_brief_md:
        check_classification_hygiene(req.remediation_brief_md)
        rev.remediation_brief_md = req.remediation_brief_md
    rev.dispatched_at = now_s
    rev.dispatched_by = persona.display_name
    rev.assessor_user_id = persona.id
    rev.assessor_name = persona.display_name
    repo.save_review(rev)

    if req.assessor_decision == "returned":
        sys_obj.lifecycle_stage = "REMEDIATION_LOOP"
    elif req.assessor_decision in ("approved", "approved-with-conditions"):
        sys_obj.lifecycle_stage = "AWAITING_SRO_SIGNOFF"
    elif req.assessor_decision == "escalated":
        sys_obj.lifecycle_stage = "ESCALATED"
    repo.save_system(sys_obj)

    pl_tasks = [t for t in rev.tasks if t.party == "PROJECT_LEAD"]
    audit = repo.append_audit(
        actor=persona,
        system_id=sys_obj.id,
        system_name=sys_obj.name,
        action_type="REMEDIATION_PACK_DISPATCHED",
        rationale=(
            f"Human-gated 1-click dispatch ({req.assessor_decision.upper()}): pushed {len(pl_tasks)} remediation task(s) "
            f"to Delivery Lead workspace & notified via {', '.join(req.notify_channels)}."
        ),
        payload={
            "review_id": rev.id,
            "decision": req.assessor_decision,
            "tasks_pushed": len(pl_tasks),
            "channels": req.notify_channels,
        },
    )
    return {
        "review": rev.model_dump(),
        "system": sys_obj.model_dump(),
        "dispatched_tasks_count": len(pl_tasks),
        "notify_channels": req.notify_channels,
        "audit_entry": audit.model_dump(),
    }


@app.post("/api/v1/assessor/systems/{system_id}/controls/{control_id}/verdict")
def record_control_verdict(
    system_id: str,
    control_id: str,
    req: AssessorControlVerdictRequest,
    persona: UserPersona = Depends(get_persona),
):
    _enforce_assessor_role(persona)
    sys_obj = _require_system_access(system_id, persona)
    resps = repo.get_responses_for_system(sys_obj.id)
    cur = resps.get(control_id)
    if not cur:
        raise HTTPException(status_code=404, detail=f"Control '{control_id}' not found.")
    check_classification_hygiene(req.assessor_note)
    cur.assessor_verdict = req.verdict
    cur.assessor_note = req.assessor_note
    cur.audited_by = persona.display_name
    cur.audited_at = utc_now()
    repo.save_response(cur)
    repo.append_audit(
        actor=persona,
        system_id=sys_obj.id,
        system_name=sys_obj.name,
        action_type="CONTROL_VERDICT_RECORDED",
        rationale=f"Recorded {req.verdict} on {control_id}: {req.assessor_note or 'Verified against submitted dossier.'}",
        payload={"control_id": control_id, "verdict": req.verdict},
    )
    return {
        "response": cur.model_dump(),
        "metrics": repo.compute_metrics_for_system(sys_obj).model_dump(),
    }


@app.patch("/api/v1/tasks/{task_id}")
def update_task_status(
    task_id: str,
    req: UpdateTaskStatusRequest,
    persona: UserPersona = Depends(get_persona),
):
    for rev in repo.list_reviews():
        for t in rev.tasks:
            if t.id == task_id:
                if t.party == "ASSURER" and persona.role not in ("ASSESSOR_1LA", "AUDITOR_2LA", "ADMIN"):
                    raise HTTPException(status_code=403, detail="Only 1LA/2LA Assessors may update Assurer controls.")
                t.status = req.status
                t.updated_at = utc_now()
                repo.save_review(rev)
                return {"task": t.model_dump()}
    raise HTTPException(status_code=404, detail="Task not found.")


# -----------------------------------------------------------------------------
# SRO Governance: Statement of Assurance (SoA) & Risk Balance Cases (RBC)
# -----------------------------------------------------------------------------
@app.post("/api/v1/governance/soa")
def sign_statement_of_assurance(req: SignSoaRequest, persona: UserPersona = Depends(get_persona)):
    _enforce_sro_role(persona)
    sys_obj = _require_system_access(req.system_id, persona)
    check_classification_hygiene(req.rationale)
    now = datetime.now(timezone.utc)
    now_s = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    valid_until = (now + timedelta(days=req.valid_months * 30)).strftime("%Y-%m-%dT%H:%M:%SZ")
    snaps = repo.list_snapshots(sys_obj.id)

    soa = StatementOfAssurance(
        id=f"SOA-{sys_obj.id.replace('SYS-', '')}-{uuid.uuid4().hex[:4].upper()}",
        system_id=sys_obj.id,
        status=req.status,
        valid_from=now_s,
        valid_until=valid_until,
        sro_user_id=persona.id,
        sro_name=persona.display_name,
        rationale=req.rationale.strip(),
        snapshot_id=snaps[0].id if snaps else None,
        signed_at=now_s,
    )
    repo.save_soa(soa)
    sys_obj.lifecycle_stage = "ASSURED_LIVE" if req.status in ("VALID", "RISK_ACCEPTED") else "ESCALATED"
    repo.save_system(sys_obj)
    audit = repo.append_audit(
        actor=persona,
        system_id=sys_obj.id,
        system_name=sys_obj.name,
        action_type=f"SOA_{req.status}",
        rationale=req.rationale.strip(),
        payload={"soa_id": soa.id, "valid_until": valid_until, "status": req.status},
    )
    return {
        "soa": soa.model_dump(),
        "metrics": repo.compute_metrics_for_system(sys_obj).model_dump(),
        "audit_entry": audit.model_dump(),
    }


@app.post("/api/v1/governance/rbc")
def create_or_approve_rbc(req: CreateOrSignRbcRequest, persona: UserPersona = Depends(get_persona)):
    """Creates a POAM/RBC; if SRO approves time-bound RBC, waives linked telemetry discrepancy cleanly."""
    sys_obj = _require_system_access(req.system_id, persona)
    if req.approve_immediately:
        _enforce_sro_role(persona)
    elif persona.role not in ("ASSESSOR_1LA", "AUDITOR_2LA", "SRO", "ADMIN"):
        raise HTTPException(status_code=403, detail="Only Assessors or SROs may raise formal RBCs/POAMs.")
    check_classification_hygiene(f"{req.title} {req.rationale} {req.compensating_controls}")

    now = datetime.now(timezone.utc)
    now_s = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    due_at = (now + timedelta(days=req.due_days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    case_id = f"{req.case_type}-2026-{uuid.uuid4().hex[:4].upper()}"

    poam = PoamCase(
        id=case_id,
        system_id=sys_obj.id,
        control_id=req.control_id,
        case_type=req.case_type,
        title=req.title.strip(),
        rationale=req.rationale.strip(),
        compensating_controls=req.compensating_controls.strip(),
        severity=req.severity,
        owner_name=req.owner_name.strip(),
        due_at=due_at,
        status="APPROVED_TIMEBOUND" if req.approve_immediately else "OPEN",
        waives_telemetry_id=req.waives_telemetry_id,
        sro_signed_by=persona.display_name if req.approve_immediately else None,
        sro_signed_at=now_s if req.approve_immediately else None,
        created_at=now_s,
    )
    repo.save_poam(poam)

    if req.approve_immediately:
        # Cleanly transition matching telemetry alert to WAIVED_BY_RBC (fixing uk-defence-cyber deadlock!)
        for alert in repo.list_telemetry(sys_obj.id):
            if (req.waives_telemetry_id and alert.id == req.waives_telemetry_id) or (
                alert.control_id == req.control_id and alert.status == "ACTIVE"
            ):
                alert.status = "WAIVED_BY_RBC"
                alert.waiving_rbc_id = poam.id
                repo.save_telemetry(alert)
        resps = repo.get_responses_for_system(sys_obj.id)
        if req.control_id in resps:
            resps[req.control_id].assessor_verdict = "WAIVED_BY_RBC"
            resps[req.control_id].assessor_note = f"Time-bound RBC {poam.id} signed by {persona.display_name} until {due_at[:10]}."
            repo.save_response(resps[req.control_id])

    audit = repo.append_audit(
        actor=persona,
        system_id=sys_obj.id,
        system_name=sys_obj.name,
        action_type="RBC_APPROVED_TIMEBOUND" if req.approve_immediately else "POAM_RAISED",
        rationale=f"{poam.id} ({req.control_id}): {req.rationale.strip()}",
        payload={"case_id": poam.id, "waives_telemetry_id": req.waives_telemetry_id},
    )
    return {
        "poam": poam.model_dump(),
        "metrics": repo.compute_metrics_for_system(sys_obj).model_dump(),
        "audit_entry": audit.model_dump(),
    }


@app.post("/api/v1/governance/rbc/{case_id}/approve")
def approve_existing_rbc(case_id: str, persona: UserPersona = Depends(get_persona)):
    _enforce_sro_role(persona)
    poams = repo.list_poams()
    target = next((p for p in poams if p.id == case_id), None)
    if not target:
        raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found.")
    sys_obj = _require_system_access(target.system_id, persona)
    target.status = "APPROVED_TIMEBOUND"
    target.sro_signed_by = persona.display_name
    target.sro_signed_at = utc_now()
    repo.save_poam(target)

    for alert in repo.list_telemetry(sys_obj.id):
        if (target.waives_telemetry_id and alert.id == target.waives_telemetry_id) or (
            alert.control_id == target.control_id and alert.status == "ACTIVE"
        ):
            alert.status = "WAIVED_BY_RBC"
            alert.waiving_rbc_id = target.id
            repo.save_telemetry(alert)

    resps = repo.get_responses_for_system(sys_obj.id)
    if target.control_id in resps:
        resps[target.control_id].assessor_verdict = "WAIVED_BY_RBC"
        repo.save_response(resps[target.control_id])

    audit = repo.append_audit(
        actor=persona,
        system_id=sys_obj.id,
        system_name=sys_obj.name,
        action_type="RBC_APPROVED_TIMEBOUND",
        rationale=f"SRO signed time-bound Risk Balance Case {target.id} waiving {target.waives_telemetry_id or target.control_id} with compensating controls until {target.due_at[:10]}.",
        payload={"case_id": target.id},
    )
    return {
        "poam": target.model_dump(),
        "metrics": repo.compute_metrics_for_system(sys_obj).model_dump(),
        "audit_entry": audit.model_dump(),
    }


# -----------------------------------------------------------------------------
# Strict NIST OSCAL 1.1.2 Export Hook & Quarantine Validator
# -----------------------------------------------------------------------------
@app.get("/api/v1/systems/{system_id}/export/oscal")
def export_oscal_bundle(
    system_id: str,
    inject_free_text: bool = Query(default=False),
    inject_binary: bool = Query(default=False),
    persona: UserPersona = Depends(get_persona),
):
    sys_obj = _require_system_access(system_id, persona)
    metrics = repo.compute_metrics_for_system(sys_obj)
    resps = repo.get_responses_for_system(sys_obj.id)
    docs = repo.list_documents(sys_obj.id, sys_obj.programme_id)
    alerts = repo.list_telemetry(sys_obj.id)

    payload = compile_oscal_assessment_results(
        system=sys_obj,
        metrics=metrics,
        responses=resps,
        docs=docs,
        alerts=alerts,
        inject_free_text_violation=inject_free_text,
        inject_binary_violation=inject_binary,
    )
    validation = validate_oscal_strict(payload)
    stripped_notes = [
        {"control_id": cid, "note": r.local_working_note}
        for cid, r in resps.items()
        if r.local_working_note.strip()
    ]
    return {
        "payload": payload,
        "validation": validation,
        "stripped_local_notes_preview": stripped_notes[:5],
    }


# -----------------------------------------------------------------------------
# AI Agent Endpoints (Google ADK: Agent 1 Delivery Co-Pilot & Agent 2 SRO Advisor)
# -----------------------------------------------------------------------------
@app.post("/api/v1/agents/delivery/chat")
async def delivery_copilot_chat(req: ChatRequest, persona: UserPersona = Depends(get_persona)):
    if not req.system_id:
        raise HTTPException(status_code=400, detail="system_id is required for Delivery Co-Pilot.")
    sys_obj = _require_system_access(req.system_id, persona)
    return await run_delivery_copilot(
        repo=repo,
        system=sys_obj,
        persona=persona,
        message=req.message,
        mode=req.mode,
        target_doc_type=req.target_doc_type,
    )


@app.post("/api/v1/agents/sro/chat")
async def sro_advisor_chat(req: ChatRequest, persona: UserPersona = Depends(get_persona)):
    return await run_sro_advisor(
        repo=repo,
        persona=persona,
        message=req.message,
        system_id=req.system_id,
        portfolio_filters=req.portfolio_filters,
    )


# -----------------------------------------------------------------------------
# Mount Built Frontend SPA (Production Cloud Run Single-Container Serve)
# -----------------------------------------------------------------------------
if FRONTEND_DIST_DIR.exists() and (FRONTEND_DIST_DIR / "index.html").exists():
    assets_dir = FRONTEND_DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        candidate = FRONTEND_DIST_DIR / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(FRONTEND_DIST_DIR / "index.html"))
