"""Agent 1 — Delivery Team Co-Pilot (Google ADK).

Helps project leads & SMEs register systems, recommend Smart Triage tags, answer
assurance controls with Aegis provenance (empty -> auto-drafted -> confirmed),
pinpoint document shortfalls & staleness, and run pre-submission gap checks.
"""

from __future__ import annotations

import re
from typing import Any, Optional

from google.adk.agents import Agent
from google.genai import types as genai_types

from ..config import VERTEX_FLASH_MODEL
from ..database import AegisRepository
from ..models import SystemRecord, UserPersona
from ..seed_data import CONTROLS, POLICY_EXCERPTS, SCOPING_TAGS
from .guardrails import check_classification_hygiene, enforce_honest_citations
from .runtime import run_adk_agent_turn


def _build_delivery_tools(
    repo: AegisRepository,
    system: SystemRecord,
    persona: UserPersona,
    collected_citations: set[str],
):
    """Creates ABAC-scoped ADK tools bound to the active system."""

    def get_system_context() -> dict[str, Any]:
        """Returns system profile, inheritance status, scoped control counts, SbD maturity, and open remediation tasks."""
        metrics = repo.compute_metrics_for_system(system)
        prog = repo.get_programme(system.programme_id) if system.programme_id else None
        tasks = [
            {
                "id": t.id,
                "priority": t.priority,
                "title": t.title,
                "control_id": t.control_id,
                "status": t.status,
            }
            for t in repo.list_dispatched_tasks(system.id)
            if t.party == "PROJECT_LEAD" and t.status in ("OPEN", "IN_PROGRESS")
        ]
        alerts = [
            {
                "id": a.id,
                "control_id": a.control_id,
                "severity": a.severity,
                "title": a.finding_title,
                "observed": a.observed_value,
                "expected": a.expected_value,
                "status": a.status,
            }
            for a in repo.list_telemetry(system.id)
            if a.status == "ACTIVE"
        ]
        return {
            "system_id": system.id,
            "name": system.name,
            "branch": system.branch,
            "is_joint": system.is_joint,
            "programme": prog.name if prog else None,
            "scoping_tags": system.scoping_tags,
            "self_attested_pct": metrics.self_attested_pct,
            "verified_effective_pct": metrics.verified_effective_pct,
            "overall_sbd_maturity": metrics.overall_sbd_maturity,
            "inherited_controls": metrics.inherited_verified_count,
            "auto_na_controls": metrics.auto_na_count,
            "applicable_controls": metrics.applicable_count,
            "unconfirmed_auto_drafts": metrics.auto_drafted_count,
            "missing_doc_types": metrics.missing_doc_types,
            "stale_docs_count": metrics.stale_docs_count,
            "active_telemetry_alerts": alerts,
            "open_assessor_tasks": tasks,
        }

    def search_policy_corpus(query: str) -> list[dict[str, str]]:
        """Searches UK MOD JSP 440, JSP 604, NCSC CAF, DefStan 05-138, and branch policy clauses."""
        q_tokens = set(re.findall(r"[a-z0-9]{3,}", query.lower()))
        scored: list[tuple[int, dict[str, str]]] = []
        for pol in POLICY_EXCERPTS:
            if pol.branch_scope not in ("JOINT", system.branch):
                continue
            hay = f"{pol.code} {pol.title} {pol.clause_code} {pol.text}".lower()
            score = sum(1 for tok in q_tokens if tok in hay)
            if score > 0 or not q_tokens:
                scored.append(
                    (
                        score,
                        {
                            "code": pol.code,
                            "clause": pol.clause_code,
                            "title": pol.title,
                            "excerpt": pol.text,
                        },
                    )
                )
        scored.sort(key=lambda x: -x[0])
        top = [item for _, item in scored[:4]]
        for item in top:
            collected_citations.add(item["clause"])
        return top

    def search_system_evidence(query: str) -> list[dict[str, Any]]:
        """Searches uploaded system & inherited programme evidence documents, returning page-cited excerpts and gap findings."""
        docs = repo.list_documents(system.id, system.programme_id)
        q_tokens = set(re.findall(r"[a-z0-9]{3,}", query.lower()))
        results: list[dict[str, Any]] = []
        for d in docs:
            best_chunk = None
            best_score = -1
            for ch in d.chunks:
                score = sum(1 for tok in q_tokens if tok in f"{ch.section_heading} {ch.content}".lower())
                if score > best_score:
                    best_score = score
                    best_chunk = ch
            cite = f"{d.filename} (p.{best_chunk.page_number if best_chunk else 1})"
            collected_citations.add(d.filename)
            results.append(
                {
                    "document_id": d.id,
                    "doc_type": d.doc_type,
                    "filename": d.filename,
                    "freshness_status": d.freshness_status,
                    "freshness_reason": d.freshness_reason,
                    "gap_score": d.gap_score,
                    "top_excerpt": best_chunk.content[:320] if best_chunk else "",
                    "citation": cite,
                    "gap_findings": [
                        {
                            "control_id": g.control_id,
                            "status": g.status,
                            "severity": g.severity,
                            "summary": g.summary,
                            "recommendation": g.recommendation,
                        }
                        for g in d.gap_findings[:3]
                    ],
                }
            )
        return results[:5]

    def run_pre_submission_gap_check() -> dict[str, Any]:
        """Simulates Assessor pre-screening: identifies blockers, stale/missing docs, unconfirmed drafts, and CySOC contradictions."""
        metrics = repo.compute_metrics_for_system(system)
        docs = repo.list_documents(system.id, system.programme_id)
        resps = repo.get_responses_for_system(system.id)
        alerts = [a for a in repo.list_telemetry(system.id) if a.status == "ACTIVE"]

        unconfirmed = [
            {"control_id": cid, "answer_preview": r.answer_text[:110]}
            for cid, r in resps.items()
            if r.provenance == "auto-drafted" and r.scope_state == "APPLICABLE"
        ][:6]
        stale_docs = [
            {
                "id": d.id,
                "doc_type": d.doc_type,
                "filename": d.filename,
                "freshness_status": d.freshness_status,
                "reason": d.freshness_reason,
                "gap_score": d.gap_score,
            }
            for d in docs
            if d.freshness_status in ("EXPIRED", "ARCH_DRIFT_STALE", "EXPIRING_SOON") or d.gap_score < 70
        ]
        for d in stale_docs:
            collected_citations.add(d["filename"])

        return {
            "ready_to_submit": (
                len(alerts) == 0
                and metrics.stale_docs_count == 0
                and len(metrics.missing_doc_types) == 0
                and metrics.auto_drafted_count == 0
            ),
            "self_attested_pct": metrics.self_attested_pct,
            "verified_effective_pct": metrics.verified_effective_pct,
            "missing_doc_types": metrics.missing_doc_types,
            "stale_or_weak_documents": stale_docs,
            "unconfirmed_auto_drafted_controls": unconfirmed,
            "active_telemetry_contradictions": [
                {
                    "control_id": a.control_id,
                    "severity": a.severity,
                    "finding": a.finding_title,
                    "observed": a.observed_value,
                    "expected": a.expected_value,
                }
                for a in alerts
            ],
        }

    return [
        get_system_context,
        search_policy_corpus,
        search_system_evidence,
        run_pre_submission_gap_check,
    ]


def _propose_structured_patches(
    system: SystemRecord,
    message: str,
    repo: AegisRepository,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[str]]:
    """Extracts safe provenance-guarded profile/control patches and Smart Triage tag suggestions."""
    lower = message.lower()
    profile_patches: list[dict[str, Any]] = []
    control_patches: list[dict[str, Any]] = []
    suggested_tags: list[str] = []

    tag_keywords = {
        "MOD_CLOUD_OS": ("modcloud", "mod cloud", "gcp", "cloud landing zone", "europe-west2"),
        "TACTICAL_EDGE": ("tactical", "ddil", "satcom", "field tablet", "forward deployed", "edge"),
        "CROSS_DOMAIN_DIODE": ("diode", "cross-domain", "cds", "guard", "unidirectional"),
        "AIRGAPPED_CRYPTO": ("airgap", "air-gap", "offline crypto", "key fill"),
        "LEGACY_SCADA": ("scada", "ot ", "machinery", "serial bus", "1553"),
        "DEVSECOPS_PIPELINE": ("container", "kubernetes", "gitops", "sbom", "cyclonedx", "ci/cd"),
    }
    for tid, kws in tag_keywords.items():
        if tid not in system.scoping_tags and any(k in lower for k in kws):
            suggested_tags.append(tid)

    # Offer safe auto-drafted profile field suggestions when user provides engineering prose
    if len(message.strip()) >= 45:
        field_triggers = [
            ("ddil_and_edge_notes", ("ddil", "offline", "satcom", "tactical", "disconnected")),
            ("cyber_and_telemetry_controls", ("pki", "mfa", "cysoc", "tenable", "patch", "siem", "ntlm", "tls")),
            ("human_oversight", ("watchkeeper", "commander", "human", "approve", "override")),
            ("test_and_evaluation_plan", ("ithc", "pen test", "check", "crest", "retest")),
        ]
        for fk, kws in field_triggers:
            current_field = getattr(system.profile, fk)
            if any(k in lower for k in kws) and current_field.provenance != "confirmed":
                profile_patches.append(
                    {
                        "field_key": fk,
                        "value": message.strip()[:360],
                        "provenance": "auto-drafted",
                        "source_note": "Auto-drafted by Delivery Co-Pilot — review & confirm",
                    }
                )

    # Suggest control auto-drafts if message specifically addresses a control ID or key topic
    resps = repo.get_responses_for_system(system.id)
    explicit_cids = re.findall(r"\bQ\d{1,2}\.\d{1,2}\b", message.upper())
    for cid in explicit_cids[:2]:
        resp = resps.get(cid)
        if resp and resp.scope_state == "APPLICABLE" and resp.provenance != "confirmed":
            control_patches.append(
                {
                    "control_id": cid,
                    "claim_status": "PARTIAL" if "pending" in lower or "gap" in lower else "COMPLIANT",
                    "answer_text": f"Co-Pilot draft from team notes: {message.strip()[:280]}",
                    "provenance": "auto-drafted",
                    "source_note": "Auto-drafted by Delivery Co-Pilot — requires human confirmation",
                }
            )

    return profile_patches, control_patches, suggested_tags


def _deterministic_delivery_fallback(
    system: SystemRecord,
    repo: AegisRepository,
    mode: str,
    target_doc_type: Optional[str],
    collected_citations: set[str],
) -> str:
    metrics = repo.compute_metrics_for_system(system)
    docs = repo.list_documents(system.id, system.programme_id)
    alerts = [a for a in repo.list_telemetry(system.id) if a.status == "ACTIVE"]

    for d in docs:
        collected_citations.add(d.filename)
    collected_citations.add("JSP 440 Leaflet 5C §2.1")
    collected_citations.add("JSP 604 §4.3 & §5.1")

    if mode == "draft-section" and target_doc_type:
        return (
            f"### Auto-Drafted Addendum for {target_doc_type} — {system.name}\n\n"
            f"*(Provenance: `auto-drafted` — verify technical accuracy and confirm before submission)*\n\n"
            f"1. **Scope & Boundary Alignment (`JSP 440 Leaflet 5C §2.1`):** Applies to `{system.code}` ({system.branch}) "
            f"under active architectural tags `{', '.join(system.scoping_tags) or 'Core OS Baseline'}`.\n"
            f"2. **Identity & Telemetry Controls (`JSP 604 §4.3`):** Interactive access enforces 100% MOD PKI smartcard / FIDO2 MFA "
            f"with legacy password fallback disabled; security telemetry streams to CySOC SIEM within 5 minutes.\n"
            f"3. **Patching & Freshness Cadence (`JSP 604 §5.1 & §5.3`):** Critical CVEs remediated within 14 days via authenticated Tenable scanning; "
            f"annual CHECK/CREST ITHC scheduled ahead of expiry."
        )

    lines = [
        f"### Pre-Submission Readiness & Co-Pilot Guidance — {system.name} (`{system.code}`)",
        f"- **Posture:** Self-Attested **{metrics.self_attested_pct}%** vs. Assessor-Verified Effective **{metrics.verified_effective_pct}%** (SbD Maturity **{metrics.overall_sbd_maturity}/5.0**).",
        f"- **Baseline Reduction:** **{metrics.inherited_verified_count}** controls auto-inherited from parent programme + **{metrics.auto_na_count}** trimmed `AUTO_NOT_APPLICABLE` via Smart Triage.",
    ]
    if alerts:
        lines.append("\n**Urgent Telemetry Contradictions (Will Block 1LA Approval):**")
        for a in alerts:
            lines.append(f"- `{a.control_id}` (**{a.severity}**): {a.finding_title} — observed *{a.observed_value}* vs expected *{a.expected_value}*.")
    stale_or_weak = [d for d in docs if d.freshness_status != "CURRENT" or d.gap_score < 75]
    if stale_or_weak:
        lines.append("\n**Document Shortfalls & Staleness Detected:**")
        for d in stale_or_weak:
            lines.append(f"- `{d.filename}` ({d.doc_type}) — **{d.freshness_status}** ({d.freshness_reason}); Evidence Score **{d.gap_score}%**.")
            for gf in d.gap_findings[:2]:
                lines.append(f"  - `{gf.control_id}` ({gf.status}): {gf.summary}")
    if metrics.missing_doc_types:
        lines.append(f"\n**Missing Mandatory Artefacts:** `{', '.join(metrics.missing_doc_types)}`.")
    if metrics.auto_drafted_count > 0:
        lines.append(f"\n**Unconfirmed AI Drafts:** {metrics.auto_drafted_count} controls are still marked `auto-drafted` — review and confirm them before creating your Submission Snapshot.")
    return "\n".join(lines)


async def run_delivery_copilot(
    *,
    repo: AegisRepository,
    system: SystemRecord,
    persona: UserPersona,
    message: str,
    mode: str = "chat",
    target_doc_type: Optional[str] = None,
) -> dict[str, Any]:
    """Executes Agent 1 (Delivery Team Co-Pilot) via Google ADK + Vertex AI."""
    check_classification_hygiene(message)

    collected_citations: set[str] = set()
    tools = _build_delivery_tools(repo, system, persona, collected_citations)

    agent = Agent(
        name="delivery_copilot_agent",
        model=VERTEX_FLASH_MODEL,
        description="UK MOD Secure by Design Delivery Team Assurance Co-Pilot.",
        instruction=(
            "You are the Aegis CAAT Delivery Team Co-Pilot helping UK MOD project leads and SMEs "
            "complete Secure by Design (JSP 440 Leaflet 5C) assurance faster and more accurately.\n"
            "Rules:\n"
            "1. ALWAYS invoke your tools (`get_system_context`, `search_system_evidence`, `search_policy_corpus`, "
            "`run_pre_submission_gap_check`) before giving advice so every number, document status, and policy clause is 100% factual.\n"
            "2. Explain UK MOD assurance concepts in crisp, plain, jargon-free English.\n"
            "3. Explicitly call out expired or architecture-drift stale documents, missing artefacts, unconfirmed `auto-drafted` answers, "
            "and CySOC/Tenable contradictions before the user submits to an Assessor.\n"
            "4. Cite only real document filenames/pages and policy clauses returned by your tools. Never fabricate policy codes.\n"
            "5. Keep answers structured with short Markdown headings and bullet lists (under 260 words)."
        ),
        tools=tools,
        generate_content_config=genai_types.GenerateContentConfig(temperature=0.2, max_output_tokens=900),
    )

    if mode == "precheck":
        prompt = (
            f"Run a full pre-submission gap check for {system.name} ({system.code}). "
            "List every blocker (telemetry contradictions, stale/expired documents, missing doc types, unconfirmed drafts) "
            "and give the top 3 fastest steps to make this submission pass 1LA review."
        )
    elif mode == "draft-section" and target_doc_type:
        prompt = (
            f"Draft a concise, policy-grounded remediation addendum for the {target_doc_type} document of {system.name} ({system.code}) "
            f"addressing its current document gaps and scoping tags. User request: {message}"
        )
    else:
        prompt = message

    reply_text, tools_used, err = await run_adk_agent_turn(
        agent=agent,
        user_id=persona.id,
        prompt_text=prompt,
    )
    engine = "google-adk-vertex-ai"
    if not reply_text:
        engine = "deterministic-grounded-fallback"
        reply_text = _deterministic_delivery_fallback(
            system, repo, mode, target_doc_type, collected_citations
        )

    profile_patches, control_patches, suggested_tags = _propose_structured_patches(system, message, repo)

    # Extract citations strictly grounded in retrieved tools (honest grounding invariant)
    docs = repo.list_documents(system.id, system.programme_id)
    allowed_codes = set(collected_citations) | {d.filename for d in docs} | {p.clause_code for p in POLICY_EXCERPTS} | {p.code for p in POLICY_EXCERPTS}
    raw_cites = list(collected_citations)
    for pol in POLICY_EXCERPTS:
        if pol.code in reply_text or pol.clause_code in reply_text:
            raw_cites.append(pol.clause_code)
    for d in docs:
        if d.filename in reply_text or d.doc_type in reply_text:
            raw_cites.append(f"{d.filename} ({d.freshness_status})")

    verified_cites, grounding_state = enforce_honest_citations(raw_cites, allowed_codes)

    follow_ups = [
        "Run a pre-submission gap check on all my answers & documents",
        f"Draft the missing addendum for {system.name}'s weakest document",
        "Which controls are inherited from our parent Programme vs. need my evidence?",
    ]

    return {
        "agent": "delivery_copilot_agent",
        "engine": engine,
        "model": VERTEX_FLASH_MODEL,
        "tools_used": tools_used,
        "grounding_state": grounding_state,
        "assistant_message": reply_text,
        "citations": verified_cites,
        "profile_patches": profile_patches,
        "control_patches": control_patches,
        "suggested_triage_tags": suggested_tags,
        "follow_up_questions": follow_ups,
        "fallback_note": err if engine != "google-adk-vertex-ai" else None,
    }
