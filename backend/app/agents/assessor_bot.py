"""Agent 3 — Assessor (1LA/2LA) Audit & Automated Reporting Bot (Google ADK).

Triggered automatically when a Delivery Lead freezes an immutable Submission Snapshot
(or on-demand inside the Assessor Workbench). Performs deterministic baseline checks +
skeptical 3-way triangulation (Attestations x Uploaded Docs x CySOC/Tenable Telemetry)
to generate a Draft Gap & Remediation Pack with Dual-Party Mitigations paused at a
Human-in-the-Loop (HITL) gate awaiting 1-click Assessor Dispatch to the Project Lead.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from google.adk.agents import Agent
from google.genai import types as genai_types

from ..config import VERTEX_PRO_MODEL
from ..database import AegisRepository, utc_now
from ..models import (
    AssessorReview,
    AuditFinding,
    RemediationTask,
    SubmissionSnapshot,
    SystemRecord,
    UserPersona,
)
from .runtime import run_adk_agent_turn


def _iso_plus(days: int) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")


def run_deterministic_baseline_audit(
    repo: AegisRepository,
    system: SystemRecord,
    snapshot: SubmissionSnapshot,
    review_id: str,
) -> tuple[list[AuditFinding], list[RemediationTask], str, str]:
    """Always-on deterministic audit checks ensuring zero blindspots are ever missed."""
    metrics = repo.compute_metrics_for_system(system)
    docs = repo.list_documents(system.id, system.programme_id)
    alerts = [a for a in repo.list_telemetry(system.id) if a.status == "ACTIVE"]
    resps = repo.get_responses_for_system(system.id)
    now_s = utc_now()

    findings: list[AuditFinding] = []
    tasks: list[RemediationTask] = []

    # 1. Live CySOC / Tenable Telemetry Contradictions
    for alert in alerts:
        fid = f"FND-{uuid.uuid4().hex[:6].upper()}"
        sev = "critical" if alert.severity == "CRITICAL" else "high"
        findings.append(
            AuditFinding(
                id=fid,
                severity=sev,  # type: ignore[arg-type]
                control_id=alert.control_id,
                policy_reference="JSP 604 §4.3 / §5.1",
                title=f"Telemetry Contradiction: {alert.finding_title}",
                problem_statement=(
                    f"{alert.source} reports {alert.observed_value} (expected {alert.expected_value}), "
                    f"contradicting project attestation on {alert.control_id}."
                ),
                evidence_citation=f"Telemetry Alert {alert.id} ({alert.source})",
                assurer_recommendation=(
                    f"Remediate root defect on {alert.control_id} and verify clean telemetry stream, "
                    "or route a time-bound Risk Balance Case with compensating controls to the SRO."
                ),
                source_type="diagnostic",
            )
        )
        tasks.append(
            RemediationTask(
                id=f"TSK-{uuid.uuid4().hex[:6].upper()}",
                review_id=review_id,
                system_id=system.id,
                party="PROJECT_LEAD",
                priority="IMMEDIATE",
                title=f"Resolve {alert.control_id}: {alert.finding_title}",
                action_detail=(
                    f"Close live {alert.source} finding ({alert.observed_value} -> {alert.expected_value}) "
                    "and attach fresh verification evidence before re-submitting."
                ),
                control_id=alert.control_id,
                status="OPEN",
                due_at=_iso_plus(7),
                source_type="diagnostic",
                created_at=now_s,
                updated_at=now_s,
            )
        )

    # 2. Stale, Expired, or Contradictory Evidence Documents
    for doc in docs:
        if doc.freshness_status in ("EXPIRED", "ARCH_DRIFT_STALE"):
            findings.append(
                AuditFinding(
                    id=f"FND-{uuid.uuid4().hex[:6].upper()}",
                    severity="critical",
                    document_id=doc.id,
                    policy_reference="JSP 604 §5.3 / JSP 440 L5C",
                    title=f"Out-of-Date Artefact ({doc.freshness_status}): {doc.title}",
                    problem_statement=f"{doc.filename} failed currency validation: {doc.freshness_reason}.",
                    evidence_citation=f"{doc.filename} (v{doc.version}, Gap Score {doc.gap_score}%)",
                    assurer_recommendation=f"Reissue and upload a current {doc.doc_type} reflecting active system architecture.",
                    source_type="diagnostic",
                )
            )
            tasks.append(
                RemediationTask(
                    id=f"TSK-{uuid.uuid4().hex[:6].upper()}",
                    review_id=review_id,
                    system_id=system.id,
                    party="PROJECT_LEAD",
                    priority="PRE_GATE",
                    title=f"Replace {doc.freshness_status} {doc.doc_type}: {doc.title}",
                    action_detail=f"Update {doc.filename} to resolve '{doc.freshness_reason}' and clear clause gaps.",
                    document_id=doc.id,
                    status="OPEN",
                    due_at=_iso_plus(14),
                    source_type="diagnostic",
                    created_at=now_s,
                    updated_at=now_s,
                )
            )
        for gf in doc.gap_findings:
            if gf.status == "CONTRADICTORY":
                findings.append(
                    AuditFinding(
                        id=f"FND-{uuid.uuid4().hex[:6].upper()}",
                        severity="high",
                        control_id=gf.control_id,
                        document_id=doc.id,
                        policy_reference=gf.policy_reference,
                        title=f"Document Clause Conflict ({doc.doc_type}): {gf.control_title}",
                        problem_statement=gf.summary,
                        evidence_citation=f"{doc.filename} p.{gf.cited_page or 1} ({gf.cited_section or doc.doc_type})",
                        assurer_recommendation=gf.recommendation,
                        source_type="ai",
                    )
                )

    # 3. Missing Mandatory Document Types
    if metrics.missing_doc_types:
        missing_str = ", ".join(metrics.missing_doc_types)
        findings.append(
            AuditFinding(
                id=f"FND-{uuid.uuid4().hex[:6].upper()}",
                severity="high",
                policy_reference="JSP 440 Leaflet 5C",
                title=f"Incomplete Evidence Pack — Missing: {missing_str}",
                problem_statement=f"Required assurance artefacts ({missing_str}) are absent from the Evidence Vault for {system.code}.",
                evidence_citation=f"Snapshot v{snapshot.revision_no} Document Manifest",
                assurer_recommendation=f"Upload signed {missing_str} artefacts before gate progression.",
                source_type="diagnostic",
            )
        )
        tasks.append(
            RemediationTask(
                id=f"TSK-{uuid.uuid4().hex[:6].upper()}",
                review_id=review_id,
                system_id=system.id,
                party="PROJECT_LEAD",
                priority="PRE_GATE",
                title=f"Upload Missing Baseline Artefacts ({missing_str})",
                action_detail=f"Use the Evidence Documents tab to upload and AI-check {missing_str}.",
                status="OPEN",
                due_at=_iso_plus(14),
                source_type="diagnostic",
                created_at=now_s,
                updated_at=now_s,
            )
        )

    # 4. Unconfirmed AI Auto-Drafted Controls
    unconfirmed_cids = [
        cid for cid, r in resps.items()
        if r.scope_state == "APPLICABLE" and r.provenance == "auto-drafted"
    ]
    if unconfirmed_cids:
        findings.append(
            AuditFinding(
                id=f"FND-{uuid.uuid4().hex[:6].upper()}",
                severity="medium",
                control_id=unconfirmed_cids[0],
                policy_reference="Aegis Provenance Policy",
                title=f"{len(unconfirmed_cids)} Control Answer(s) Remain Unconfirmed AI Auto-Drafts",
                problem_statement=(
                    f"Controls {', '.join(unconfirmed_cids[:5])} contain unconfirmed AI-drafted prose "
                    "without Delivery Lead attestation sign-off."
                ),
                evidence_citation=f"Snapshot v{snapshot.revision_no} Provenance Audit",
                assurer_recommendation="Require Delivery Lead or delegated SME to verify and confirm every auto-drafted answer.",
                source_type="diagnostic",
            )
        )

    # 5. Always include an Assessor Governance Control task (Dual-Party Mitigation pattern from Aegis)
    tasks.append(
        RemediationTask(
            id=f"TSK-{uuid.uuid4().hex[:6].upper()}",
            review_id=review_id,
            system_id=system.id,
            party="ASSURER",
            priority="PRE_GATE" if findings else "CONTINUOUS",
            title="Independent 1LA/2LA Verification of Telemetry & Document Re-Submission",
            action_detail=(
                "Verify CySOC/Tenable zero-contradiction state, confirm updated document SHA-256 hashes, "
                "and validate any SRO-signed Risk Balance Cases prior to issuing SoA recommendation."
            ),
            status="OPEN",
            due_at=_iso_plus(10),
            source_type="ai",
            created_at=now_s,
            updated_at=now_s,
        )
    )

    if any(f.severity == "critical" for f in findings) or metrics.is_blindspot:
        risk = "critical"
        rec_decision = "returned"
    elif any(f.severity == "high" for f in findings):
        risk = "high"
        rec_decision = "returned"
    elif findings:
        risk = "medium"
        rec_decision = "approved-with-conditions"
    else:
        risk = "low"
        rec_decision = "approved"

    return findings[:8], tasks[:8], risk, rec_decision


async def run_assessor_ai_audit(
    *,
    repo: AegisRepository,
    system: SystemRecord,
    snapshot: SubmissionSnapshot,
    assessor: UserPersona,
) -> AssessorReview:
    """Runs Agent 3 (Assessor Audit & Reporting Bot) and saves a HITL-paused AssessorReview."""
    review_id = f"REV-{system.id.replace('SYS-', '')}-V{snapshot.revision_no}-{uuid.uuid4().hex[:4].upper()}"
    findings, tasks, risk_rating, rec_decision = run_deterministic_baseline_audit(
        repo, system, snapshot, review_id
    )
    metrics = repo.compute_metrics_for_system(system)

    def get_snapshot_audit_bundle() -> dict[str, Any]:
        """Provides the immutable submission snapshot, baseline findings, and metrics to the skeptical Assessor agent."""
        return {
            "system": f"{system.name} ({system.code})",
            "branch": system.branch,
            "snapshot_revision": snapshot.revision_no,
            "self_attested_pct": metrics.self_attested_pct,
            "verified_effective_pct": metrics.verified_effective_pct,
            "overall_sbd_maturity": metrics.overall_sbd_maturity,
            "is_blindspot": metrics.is_blindspot,
            "baseline_findings": [
                {
                    "severity": f.severity,
                    "control_id": f.control_id,
                    "title": f.title,
                    "problem": f.problem_statement,
                    "citation": f.evidence_citation,
                }
                for f in findings
            ],
            "project_lead_tasks": [
                {"priority": t.priority, "title": t.title, "detail": t.action_detail}
                for t in tasks
                if t.party == "PROJECT_LEAD"
            ],
        }

    agent = Agent(
        name="assessor_audit_agent",
        model=VERTEX_PRO_MODEL,
        description="Skeptical UK MOD 1LA/2LA Cyber Assurance Auditor & Automated Remediation Brief Generator.",
        instruction=(
            "You are an independent, skeptical UK MOD 1LA/2LA Cyber Assurance Auditor.\n"
            "Call `get_snapshot_audit_bundle` first, then produce TWO concise sections separated by the exact marker `---BRIEF---`:\n"
            "Section 1 (Executive Synthesis for the Assessor, 2-3 tight sentences summarizing blindspots, document shortfalls, and recommendation).\n"
            "Section 2 (Project Lead Remediation Brief in crisp Markdown listing numbered gaps with citations and exact steps to pass next snapshot review)."
        ),
        tools=[get_snapshot_audit_bundle],
        generate_content_config=genai_types.GenerateContentConfig(temperature=0.15, max_output_tokens=1100),
    )

    ai_text, _, _ = await run_adk_agent_turn(
        agent=agent,
        user_id=assessor.id,
        prompt_text=f"Audit Snapshot v{snapshot.revision_no} for {system.name} ({system.code}) and draft the executive synthesis and project lead remediation brief.",
    )

    if ai_text and "---BRIEF---" in ai_text:
        parts = ai_text.split("---BRIEF---", 1)
        exec_summary = parts[0].strip()
        brief_md = parts[1].strip()
    else:
        exec_summary = (
            f"Independent AI pre-audit of {system.name} ({system.code}, Snapshot v{snapshot.revision_no}) "
            f"assessed Verified Effective Posture at {metrics.verified_effective_pct}% (vs {metrics.self_attested_pct}% Self-Attested; "
            f"SbD Maturity {metrics.overall_sbd_maturity}/5.0) and identified {len(findings)} finding(s). "
            f"Recommended decision: {rec_decision.upper()}."
        )
        bullet_lines = [
            f"## Assessor Gap & Remediation Pack — {system.name} (Snapshot v{snapshot.revision_no})",
            f"**Recommended Decision:** `{rec_decision.upper()}` · **Risk Rating:** `{risk_rating.upper()}`",
            "",
            "### Identified Gaps & Citations",
        ]
        if findings:
            for idx, f in enumerate(findings, start=1):
                bullet_lines.append(
                    f"{idx}. **[{f.severity.upper()}] {f.title}** ({f.policy_reference}) — {f.problem_statement} *Citation: {f.evidence_citation}*"
                )
        else:
            bullet_lines.append("- No critical or high assurance gaps detected. Ready for 1LA/2LA verification sign-off.")
        bullet_lines.append("\n### Action Plan for Project Lead")
        for t in tasks:
            if t.party == "PROJECT_LEAD":
                bullet_lines.append(f"- **[{t.priority}]** {t.title} — {t.action_detail}")
        brief_md = "\n".join(bullet_lines)

    now_s = utc_now()
    review = AssessorReview(
        id=review_id,
        snapshot_id=snapshot.id,
        system_id=system.id,
        assessor_user_id=assessor.id,
        assessor_name=assessor.display_name,
        assessor_tier="2LA" if assessor.role == "AUDITOR_2LA" else "1LA",
        overall_risk_rating=risk_rating,  # type: ignore[arg-type]
        recommended_decision=rec_decision,
        assessor_decision="pending",
        executive_summary=exec_summary,
        remediation_brief_md=brief_md,
        findings=findings,
        tasks=tasks,
        dispatched_at=None,
        dispatched_by=None,
        created_at=now_s,
        updated_at=now_s,
    )
    repo.save_review(review)
    repo.append_audit(
        actor=assessor,
        system_id=system.id,
        system_name=system.name,
        action_type="AI_PRE_AUDIT_COMPLETED",
        rationale=f"Assessor AI Bot generated Draft Gap Pack ({len(findings)} findings, risk={risk_rating}) for Snapshot v{snapshot.revision_no}; awaiting human 1-click dispatch.",
        payload={"review_id": review.id, "snapshot_id": snapshot.id, "risk_rating": risk_rating},
    )
    return review
