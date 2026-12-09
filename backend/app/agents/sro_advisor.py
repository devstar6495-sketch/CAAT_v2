"""Agent 2 — SRO Portfolio Advisor Chatbot (Google ADK).

Strictly read-only executive AI advisor ABAC-scoped to the SRO's authorised portfolio.
Interrogates gaps, risk severity, blindspots, existing vs recommended mitigations,
runs deterministic 'what-if' risk-reduction simulations, and drafts SoA/RBC rationales.
"""

from __future__ import annotations

from typing import Any, Optional

from google.adk.agents import Agent
from google.genai import types as genai_types

from ..config import VERTEX_FLASH_MODEL
from ..database import AegisRepository
from ..models import UserPersona
from ..seed_data import ASSURANCE_DOMAINS, CONTROLS, POLICY_EXCERPTS, SBD_PRINCIPLES
from ..scoring import compute_portfolio_dashboard
from .guardrails import check_classification_hygiene, enforce_honest_citations
from .runtime import run_adk_agent_turn


def _build_sro_tools(
    repo: AegisRepository,
    persona: UserPersona,
    portfolio_filters: dict[str, Any],
    collected_citations: set[str],
):
    """Creates strictly read-only, ABAC-filtered ADK tools for the SRO Portfolio Advisor."""

    def _get_scoped_systems():
        systems = repo.filter_systems_for_persona(persona)
        br = portfolio_filters.get("branch")
        if br and br != "ALL":
            systems = [s for s in systems if s.branch == br]
        prog = portfolio_filters.get("programme_id")
        if prog and prog != "ALL":
            systems = [s for s in systems if s.programme_id == prog]
        if portfolio_filters.get("blindspot_only"):
            systems = [
                s for s in systems if repo.compute_metrics_for_system(s).is_blindspot
            ]
        return systems

    def query_portfolio_posture() -> dict[str, Any]:
        """Returns deterministic portfolio KPIs, blindspots, verified vs self-attested posture, and expiry counts across the SRO's authorised systems."""
        systems = _get_scoped_systems()
        progs = {p.id: p for p in repo.list_programmes()}
        users = {u.id: u for u in repo.list_users()}
        dash = compute_portfolio_dashboard(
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
            audit_trail=repo.list_audit_trail(10),
        )
        summary_systems = []
        for item in dash.systems:
            collected_citations.add(item.system.code)
            summary_systems.append(
                {
                    "system_id": item.system.id,
                    "code": item.system.code,
                    "name": item.system.name,
                    "branch": item.system.branch,
                    "lifecycle_stage": item.system.lifecycle_stage,
                    "soa_status": item.metrics.soa_status,
                    "soa_valid_until": item.metrics.soa_valid_until,
                    "self_attested_pct": item.metrics.self_attested_pct,
                    "verified_effective_pct": item.metrics.verified_effective_pct,
                    "trust_gap_pct": item.metrics.trust_gap_pct,
                    "overall_sbd_maturity": item.metrics.overall_sbd_maturity,
                    "is_blindspot": item.metrics.is_blindspot,
                    "unresolved_discrepancies": item.metrics.unresolved_discrepancies,
                    "active_critical_cves": item.metrics.active_critical_cves,
                    "stale_docs_count": item.metrics.stale_docs_count,
                    "missing_doc_types": item.metrics.missing_doc_types,
                    "open_poams": item.metrics.open_poams,
                    "composite_risk_score": item.metrics.composite_risk_score,
                }
            )
        return {
            "persona": persona.display_name,
            "role": persona.role,
            "total_systems": dash.total_systems,
            "assured_systems": dash.assured_systems,
            "mean_self_attested_pct": dash.mean_self_attested_pct,
            "mean_verified_effective_pct": dash.mean_verified_effective_pct,
            "mean_sbd_maturity": dash.mean_sbd_maturity,
            "blindspot_count": dash.blindspot_count,
            "total_unresolved_discrepancies": dash.total_unresolved_discrepancies,
            "total_critical_cves": dash.total_critical_cves,
            "stale_or_expiring_items": dash.stale_or_expiring_items,
            "tlb_sbd_breakdown": [
                {
                    "tlb_code": t.tlb_code,
                    "tlb_name": t.tlb_name,
                    "system_count": t.system_count,
                    "mean_verified_pct": t.mean_verified_pct,
                    "mean_sbd_maturity": t.mean_sbd_maturity,
                    "unresolved_discrepancies": t.unresolved_discrepancies,
                    "sbd_scores": {p.code: p.maturity for p in t.sbd_principles},
                }
                for t in dash.tlb_sbd_summary
            ],
            "systems_ranked_by_risk": summary_systems,
            "urgent_expiries": [t.model_dump() for t in dash.expiry_timeline[:6]],
        }

    def inspect_system_risk_dossier(system_id_or_name: str) -> dict[str, Any]:
        """Inspects a specific authorised system's exact gaps, telemetry contradictions, stale documents, and existing mitigations/RBCs."""
        systems = _get_scoped_systems()
        q = system_id_or_name.lower()
        target = next(
            (s for s in systems if q in s.id.lower() or q in s.name.lower() or q in s.code.lower()),
            None,
        )
        if not target:
            return {"error": f"No authorised system matching '{system_id_or_name}' in your ABAC scope."}

        collected_citations.add(target.code)
        metrics = repo.compute_metrics_for_system(target)
        alerts = repo.list_telemetry(target.id)
        docs = repo.list_documents(target.id, target.programme_id)
        poams = repo.list_poams(target.id)
        tasks = repo.list_all_tasks(target.id)

        for d in docs:
            collected_citations.add(d.filename)

        return {
            "system_id": target.id,
            "code": target.code,
            "name": target.name,
            "branch": target.branch,
            "soa_status": metrics.soa_status,
            "soa_valid_until": metrics.soa_valid_until,
            "self_attested_pct": metrics.self_attested_pct,
            "verified_effective_pct": metrics.verified_effective_pct,
            "is_blindspot": metrics.is_blindspot,
            "sbd_principles": [
                {"code": p.code, "title": p.title, "maturity": p.maturity, "rag": p.rag, "discrepancies": p.discrepancy_count}
                for p in metrics.sbd_principles
            ],
            "telemetry_contradictions": [a.model_dump() for a in alerts],
            "document_health": [
                {
                    "filename": d.filename,
                    "doc_type": d.doc_type,
                    "freshness": d.freshness_status,
                    "reason": d.freshness_reason,
                    "gap_score": d.gap_score,
                    "top_gaps": [g.summary for g in d.gap_findings[:2]],
                }
                for d in docs
            ],
            "existing_mitigations_and_rbcs": [
                {
                    "id": p.id,
                    "type": p.case_type,
                    "control_id": p.control_id,
                    "title": p.title,
                    "status": p.status,
                    "compensating_controls": p.compensating_controls,
                    "due_at": p.due_at,
                }
                for p in poams
            ],
            "assessor_remediation_tasks": [
                {"id": t.id, "party": t.party, "priority": t.priority, "title": t.title, "status": t.status}
                for t in tasks[:6]
            ],
        }

    def simulate_mitigation_impact(
        system_id_or_name: str,
        waive_with_rbc: bool = True,
        patch_critical_cves: bool = True,
        renew_stale_docs: bool = True,
    ) -> dict[str, Any]:
        """Deterministic what-if simulator showing how specific mitigations improve Verified Effective Score, SbD maturity, and Blindspot status."""
        systems = _get_scoped_systems()
        q = system_id_or_name.lower()
        target = next(
            (s for s in systems if q in s.id.lower() or q in s.name.lower() or q in s.code.lower()),
            None,
        )
        if not target:
            return {"error": f"No authorised system matching '{system_id_or_name}' in your ABAC scope."}

        cur = repo.compute_metrics_for_system(target)
        projected_verified = cur.verified_effective_pct
        projected_cves = cur.active_critical_cves
        projected_disc = cur.unresolved_discrepancies
        actions_modeled: list[str] = []

        if patch_critical_cves and projected_cves > 0:
            projected_cves = 0
            projected_verified = min(98, projected_verified + 12)
            projected_disc = max(0, projected_disc - 1)
            actions_modeled.append("Remediate all Critical Tenable CVEs (closes Q5.2 SLA breach)")
        if waive_with_rbc and projected_disc > 0:
            projected_verified = min(98, projected_verified + projected_disc * 6)
            projected_disc = 0
            actions_modeled.append("Approve time-bound Risk Balance Case with compensating bastion/MFA controls")
        if renew_stale_docs and (cur.stale_docs_count > 0 or cur.missing_doc_types):
            projected_verified = min(98, projected_verified + cur.stale_docs_count * 5 + len(cur.missing_doc_types) * 3)
            actions_modeled.append("Reissue stale HLD/ITHC and upload missing core artefacts")

        projected_blindspot = (cur.self_attested_pct >= 75) and (projected_cves >= 4 or projected_disc >= 2)
        projected_maturity = round(min(4.8, (projected_verified / 100.0) * 5.0), 1)
        collected_citations.add(target.code)

        return {
            "system": f"{target.name} ({target.code})",
            "current": {
                "verified_effective_pct": cur.verified_effective_pct,
                "sbd_maturity": cur.overall_sbd_maturity,
                "is_blindspot": cur.is_blindspot,
                "unresolved_discrepancies": cur.unresolved_discrepancies,
                "active_critical_cves": cur.active_critical_cves,
            },
            "projected": {
                "verified_effective_pct": projected_verified,
                "sbd_maturity": projected_maturity,
                "is_blindspot": projected_blindspot,
                "unresolved_discrepancies": projected_disc,
                "active_critical_cves": projected_cves,
                "quadrant_move": (
                    "Blindspot Zone -> Target Accredited Zone"
                    if cur.is_blindspot and not projected_blindspot
                    else "Improved Verified Posture"
                ),
            },
            "actions_modeled": actions_modeled,
            "note": "Simulation is read-only. Formal SRO SoA or RBC sign-off is required in the Governance modal to apply changes.",
        }

    def draft_governance_rationale(system_id_or_name: str, decision_type: str = "RBC") -> dict[str, str]:
        """Drafts an executive Statement of Assurance (SoA) or Risk Balance Case (RBC) rationale for human SRO review."""
        systems = _get_scoped_systems()
        q = system_id_or_name.lower()
        target = next(
            (s for s in systems if q in s.id.lower() or q in s.name.lower() or q in s.code.lower()),
            None,
        )
        if not target:
            return {"error": f"No authorised system matching '{system_id_or_name}'."}
        cur = repo.compute_metrics_for_system(target)
        collected_citations.add(target.code)
        if decision_type.upper() == "SOA":
            draft = (
                f"As SRO for {target.name} ({target.code}), I authorise a time-bound Statement of Assurance based on "
                f"{cur.verified_effective_pct}% Assessor-Verified posture (SbD Maturity {cur.overall_sbd_maturity}/5.0), "
                f"subject to continuous CySOC/Tenable telemetry monitoring and closure of {cur.open_poams} tracked PoA&M item(s)."
            )
        else:
            draft = (
                f"Time-bound 60-day Risk Balance Case authorised for {target.name} ({target.code}) to maintain operational continuity "
                f"while compensating controls (MOD bastion ingress ACLs + heightened CySOC EDR containment) remain enforced and "
                f"1LA Assessor verifies permanent remediation."
            )
        return {
            "system_id": target.id,
            "decision_type": decision_type.upper(),
            "draft_rationale": draft,
            "governance_notice": "Read-only draft — explicit SRO human approval required.",
        }

    return [
        query_portfolio_posture,
        inspect_system_risk_dossier,
        simulate_mitigation_impact,
        draft_governance_rationale,
    ]


def _deterministic_sro_fallback(
    repo: AegisRepository,
    persona: UserPersona,
    portfolio_filters: dict[str, Any],
    collected_citations: set[str],
) -> str:
    tools = _build_sro_tools(repo, persona, portfolio_filters, collected_citations)
    posture = tools[0]()
    top_risk = posture["systems_ranked_by_risk"][:3]
    lines = [
        f"### Executive Portfolio Risk Brief — {persona.display_name}",
        f"- **Scope:** **{posture['total_systems']}** authorised systems (**{posture['assured_systems']}** currently assured). "
        f"Mean **Verified Effective Posture: {posture['mean_verified_effective_pct']}%** vs Self-Attested **{posture['mean_self_attested_pct']}%** "
        f"(SbD Maturity **{posture['mean_sbd_maturity']}/5.0**).",
        f"- **Risk Exposure:** **{posture['blindspot_count']}** Blindspot alert(s), **{posture['total_unresolved_discrepancies']}** unresolved CySOC/Tenable discrepancies, "
        f"**{posture['total_critical_cves']}** Critical CVEs, and **{posture['stale_or_expiring_items']}** expired/stale/30-day items.",
        "\n**Highest-Risk Systems Requiring SRO Attention:**",
    ]
    for s in top_risk:
        collected_citations.add(s["code"])
        flag = " · **BLINDSPOT**" if s["is_blindspot"] else ""
        lines.append(
            f"- **{s['name']} (`{s['code']}`{flag})**: Verified **{s['verified_effective_pct']}%** (Self-Attested {s['self_attested_pct']}%) · "
            f"{s['active_critical_cves']} Critical CVEs · {s['unresolved_discrepancies']} Discrepancies · {s['stale_docs_count']} Stale Doc(s) · SoA `{s['soa_status']}`."
        )
    if top_risk and top_risk[0]["is_blindspot"]:
        sim = tools[2](top_risk[0]["system_id"])
        lines.append(
            f"\n**Fastest Path to Green ({top_risk[0]['name']}):** "
            f"Patching critical CVEs, issuing a time-bound RBC for active discrepancies with compensating bastion ACLs, and renewing stale HLD/ITHC "
            f"lifts Verified Posture from **{sim['current']['verified_effective_pct']}% → {sim['projected']['verified_effective_pct']}%** "
            f"and clears the **Blindspot Zone**."
        )
    return "\n".join(lines)


async def run_sro_advisor(
    *,
    repo: AegisRepository,
    persona: UserPersona,
    message: str,
    system_id: Optional[str] = None,
    portfolio_filters: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """Executes Agent 2 (SRO Portfolio Advisor Chatbot) via Google ADK + Vertex AI."""
    check_classification_hygiene(message)
    filters = dict(portfolio_filters or {})
    collected_citations: set[str] = set()
    tools = _build_sro_tools(repo, persona, filters, collected_citations)

    agent = Agent(
        name="sro_advisor_agent",
        model=VERTEX_FLASH_MODEL,
        description="Read-only ABAC-scoped UK MOD Senior Responsible Owner (SRO) Portfolio Risk Advisor.",
        instruction=(
            f"You are the Aegis CAAT SRO Portfolio Advisor serving {persona.display_name} ({persona.rank_or_title}).\n"
            "Rules:\n"
            "1. ALWAYS query your live tools (`query_portfolio_posture`, `inspect_system_risk_dossier`, `simulate_mitigation_impact`, "
            "`draft_governance_rationale`) before answering. Never guess system scores or CVE counts.\n"
            "2. Highlight the trust gap between Self-Attested % and Assessor-Verified Effective %, call out Blindspot systems, "
            "quantify risk clearly (Critical CVEs, CySOC discrepancies, expired/stale documents, expiring SoAs), and explain both existing "
            "mitigations (PoA&Ms/RBCs) and recommended compensating controls.\n"
            "3. You are STRICTLY READ-ONLY — never claim you have approved an SoA or RBC; remind the SRO to use the formal Sign-Off button.\n"
            "4. Never discuss systems outside the results returned by your ABAC-scoped tools.\n"
            "5. Be concise, decision-oriented, and structured in clear executive Markdown bullets (under 280 words)."
        ),
        tools=tools,
        generate_content_config=genai_types.GenerateContentConfig(temperature=0.2, max_output_tokens=950),
    )

    focused_prompt = (
        f"[Context: Focus system = {system_id}] {message}" if system_id else message
    )

    reply_text, tools_used, err = await run_adk_agent_turn(
        agent=agent,
        user_id=persona.id,
        prompt_text=focused_prompt,
    )
    engine = "google-adk-vertex-ai"
    if not reply_text:
        engine = "deterministic-grounded-fallback"
        reply_text = _deterministic_sro_fallback(repo, persona, filters, collected_citations)

    scoped_systems = repo.filter_systems_for_persona(persona)
    allowed_codes = set(collected_citations) | {s.code for s in scoped_systems} | {p.code for p in POLICY_EXCERPTS}
    verified_cites, grounding_state = enforce_honest_citations(list(collected_citations), allowed_codes)

    return {
        "agent": "sro_advisor_agent",
        "engine": engine,
        "model": VERTEX_FLASH_MODEL,
        "read_only_enforced": True,
        "tools_used": tools_used,
        "grounding_state": grounding_state,
        "assistant_message": reply_text,
        "citations": verified_cites,
        "suggested_prompts": [
            "Which of my systems are Blindspots or highest risk right now?",
            "What expired or architecture-drift stale documents threaten upcoming SoAs?",
            "Simulate closing critical CVEs & issuing an RBC on Bowman OS — how does posture move?",
            "Draft a time-bound Risk Balance Case rationale for my highest-risk system",
        ],
        "fallback_note": err if engine != "google-adk-vertex-ai" else None,
    }
