"""Rich UK MOD synthetic seed dataset for Aegis CAAT.

Combines:
- Authentic 108 controls & 6 scoping tags (controls_baseline.json)
- 7 UK MOD JSP 440 Leaflet 5C Secure by Design Principles (mod-caat)
- 12 UK MOD branch/joint policy excerpts (aegis)
- 2 Programmes with control inheritance (MODCloud Official LZ, Type 26 Fleet Platform)
- 7 Systems across all 5 UK Defence Branches (incl. Bowman OS blindspot & Project Aegis)
- Evidence Documents spanning CURRENT, EXPIRING_SOON, EXPIRED, and ARCH_DRIFT_STALE
- CySOC/Tenable telemetry alerts, Submission Snapshots, Assessor AI pre-audits, PoA&Ms/RBCs, and SoAs
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from .models import (
    AssessorReview,
    AssuranceDomainDef,
    AuditFinding,
    CapabilityProfile,
    ControlDef,
    ControlResponse,
    DocumentChunk,
    DocumentGapFinding,
    EvidenceDocument,
    PoamCase,
    PolicyExcerpt,
    ProfileField,
    Programme,
    RemediationTask,
    SbdPrincipleDef,
    ScopingTagDef,
    StatementOfAssurance,
    SubmissionSnapshot,
    SystemRecord,
    TelemetryAlert,
    UserPersona,
)
from .scoring import evaluate_control_scope

BASELINE_PATH = Path(__file__).resolve().parent / "controls_baseline.json"
_BASELINE = json.loads(BASELINE_PATH.read_text(encoding="utf-8"))

SCOPING_TAGS: list[ScopingTagDef] = [ScopingTagDef(**t) for t in _BASELINE["scoping_tags"]]
ASSURANCE_DOMAINS: list[AssuranceDomainDef] = [
    AssuranceDomainDef(**d) for d in _BASELINE["assurance_domains"]
]
CONTROLS: list[ControlDef] = [ControlDef(**c) for c in _BASELINE["controls"]]
CONTROLS_BY_ID: dict[str, ControlDef] = {c.id: c for c in CONTROLS}

# UK MOD Top Level Budgets (TLB) catalog with accessible GOV.UK chart palette
TLB_CATALOG: list[dict[str, str]] = [
    {"tlb_code": "ARMY_CMD", "tlb_name": "Army Command", "short_label": "Army Cmd", "color": "#00703c"},
    {"tlb_code": "NAVY_CMD", "tlb_name": "Navy Command", "short_label": "Navy Cmd", "color": "#1d70b8"},
    {"tlb_code": "AIR_CMD", "tlb_name": "Air Command", "short_label": "Air Cmd", "color": "#003078"},
    {"tlb_code": "STRATCOM", "tlb_name": "UK Strategic Command", "short_label": "UKStratCom", "color": "#4c2c92"},
    {"tlb_code": "DES_DD", "tlb_name": "DE&S / Defence Digital", "short_label": "DE&S / DD", "color": "#f47738"},
]
TLB_BY_CODE: dict[str, dict[str, str]] = {t["tlb_code"]: t for t in TLB_CATALOG}


def default_tlb_for_branch(branch: str, is_joint: bool = False) -> tuple[str, str]:
    if is_joint and branch in ("NAVY", "ARMY", "RAF"):
        return ("DES_DD", TLB_BY_CODE["DES_DD"]["tlb_name"])
    mapping = {
        "ARMY": "ARMY_CMD",
        "NAVY": "NAVY_CMD",
        "RAF": "AIR_CMD",
        "CYBER": "STRATCOM",
        "SPACE": "STRATCOM",
    }
    code = mapping.get(branch, "STRATCOM")
    return (code, TLB_BY_CODE[code]["tlb_name"])

SBD_PRINCIPLES: list[SbdPrincipleDef] = [
    SbdPrincipleDef(
        id=1,
        code="SbD-P1",
        title="Understand and define context",
        summary="Operational mission context, data classification boundaries, CMDB assets, and threat surface baselined.",
        target_maturity=4.0,
    ),
    SbdPrincipleDef(
        id=2,
        code="SbD-P2",
        title="Plan the security activities",
        summary="Through-life cyber funding, resourcing, clearance governance, and assurance milestones mapped to delivery cadence.",
        target_maturity=4.0,
    ),
    SbdPrincipleDef(
        id=3,
        code="SbD-P3",
        title="Implement continuous risk management",
        summary="Evergreen cyber risk register aligned to cATO/Tenable telemetry, patching SLAs, and SRO risk appetite.",
        target_maturity=4.0,
    ),
    SbdPrincipleDef(
        id=4,
        code="SbD-P4",
        title="Define security controls",
        summary="Standardised MODCloud / zero-trust IAM, PKI MFA, network micro-segmentation, and sovereign cryptography applied.",
        target_maturity=4.0,
    ),
    SbdPrincipleDef(
        id=5,
        code="SbD-P5",
        title="Engage and manage the supply chain",
        summary="DefStan 05-138 compliance, CycloneDX SBOM attestation, sovereign residency, and vendor access controls.",
        target_maturity=4.0,
    ),
    SbdPrincipleDef(
        id=6,
        code="SbD-P6",
        title="Assure, verify and test",
        summary="Annual CHECK/CREST ITHCs, authenticated scanning, CIS baselines, and CySOC detection verification.",
        target_maturity=4.0,
    ),
    SbdPrincipleDef(
        id=7,
        code="SbD-P7",
        title="Plan the through-life approach",
        summary="24/7 CySOC telemetry ingestion, immutable backups, degraded-mode resilience, and secure decommissioning.",
        target_maturity=4.0,
    ),
]

POLICY_EXCERPTS: list[PolicyExcerpt] = [
    PolicyExcerpt(
        id="pol-jsp440-5c",
        code="JSP 440 L5C",
        title="MOD Secure by Design (SbD) Assurance Policy",
        branch_scope="JOINT",
        clause_code="JSP 440 Leaflet 5C §2.1",
        text="Every Defence capability must demonstrate continuous risk management across the 7 Secure by Design principles, supported by live assurance artefacts rather than point-in-time paper accreditation.",
    ),
    PolicyExcerpt(
        id="pol-jsp604-iam",
        code="JSP 604",
        title="Defence Manual of Cyber Security — Identity & Patch Governance",
        branch_scope="JOINT",
        clause_code="JSP 604 §4.3 & §5.1",
        text="Phishing-resistant MOD PKI smartcard or FIDO2 MFA is mandatory for 100% of interactive and privileged sessions with zero legacy password fallback. Critical CVEs (CVSS >= 9.0) must be remediated within 14 calendar days or governed by an SRO-signed time-bound Risk Balance Case.",
    ),
    PolicyExcerpt(
        id="pol-jsp604-ithc",
        code="JSP 604",
        title="IT Health Check (ITHC) Currency & Scope Requirement",
        branch_scope="JOINT",
        clause_code="JSP 604 §5.3",
        text="CHECK/CREST IT Health Checks remain valid for a maximum of 12 months and must be re-scoped whenever material architecture, external interconnection, or tactical edge changes occur.",
    ),
    PolicyExcerpt(
        id="pol-ncsc-caf",
        code="NCSC CAF",
        title="Cyber Assessment Framework — Protective Monitoring & Resilience",
        branch_scope="JOINT",
        clause_code="NCSC CAF C1.a & D1.b",
        text="Security events from IdPs, firewalls, endpoints, and critical apps must stream to CySOC within 5 minutes. Backups must be cryptographically immutable and restoration-tested every 90 days.",
    ),
    PolicyExcerpt(
        id="pol-defstan-05138",
        code="DefStan 05-138",
        title="Cyber Security for Defence Suppliers & ISN 2025/02 SBOM",
        branch_scope="JOINT",
        clause_code="DefStan 05-138 §4 & ISN 2025/02",
        text="Internal delivery teams must archive signed CycloneDX 1.6 SBOMs per release build and verify prime/tier-1 Cyber Risk Profiles; suppliers must not receive unescorted persistent VPN access.",
    ),
    PolicyExcerpt(
        id="pol-modcloud",
        code="MOD Cloud Policy",
        title="MODCloud Official-Sensitive Landing Zone Shared Responsibility",
        branch_scope="JOINT",
        clause_code="MOD Cloud Policy §4.2",
        text="Workloads hosted on accredited MODCloud OS landing zones inherit verified facility, hypervisor, and UK sovereign KMS controls provided the parent landing zone Statement of Assurance remains valid.",
    ),
    PolicyExcerpt(
        id="pol-army-lcsa04",
        code="LCSA-04",
        title="Land Capability Safety & Tactical Edge Assurance Directive",
        branch_scope="ARMY",
        clause_code="LCSA-04 §2.3 & ARM-SEC-12 §2.0",
        text="Field-deployed Army capabilities must enforce bounded offline PKI cache TTL (<=72h), hardware-rooted encryption at rest, single-action cryptographic zeroisation, and contested RF/EW fallback.",
    ),
    PolicyExcerpt(
        id="pol-navy-mar07",
        code="RN-MAR-07",
        title="Maritime Platform & Afloat DDIL Assurance Code",
        branch_scope="NAVY",
        clause_code="RN-MAR-07 §2.4 & RN-CIS-03 §3.4",
        text="Royal Navy afloat systems and platform twins must isolate legacy shipboard OT networks via unidirectional gateways, maintain local encrypted DDIL log buffering (>=14 days), and preserve COLREGs human-on-the-loop authority.",
    ),
    PolicyExcerpt(
        id="pol-raf-air09",
        code="RAF-AIR-09",
        title="Airworthiness & Mission Enclave Assurance Standard",
        branch_scope="RAF",
        clause_code="RAF-AIR-09 §1.4 & RAF-DATA-05 §2.1",
        text="RAF mission planning enclaves must enforce NCSC-assured hardware cross-domain diodes, signed model/mission data integrity checks, and offline patch media custody procedures.",
    ),
    PolicyExcerpt(
        id="pol-cyber-ops06",
        code="CYB-OPS-06",
        title="Defensive Cyber Autonomy & CySOC Telemetry Standard",
        branch_scope="CYBER",
        clause_code="CYB-OPS-06 §3.1",
        text="CySOC federated brokers must enforce strict allow-list JSON/OSCAL schema validation, mTLS workload identity, silent-host watchdogs (<15 min alert), and WORM 12-month log retention.",
    ),
    PolicyExcerpt(
        id="pol-space-orb08",
        code="SPC-ORB-08",
        title="UK Space Command Ground Segment & Crypto Custody Code",
        branch_scope="SPACE",
        clause_code="SPC-ORB-08 §2.2 & JSP 440 Cry §5",
        text="Ground segment telemetry hubs must enforce dual-person integrity for all offline cryptographic key fills, hardware PKI MFA for scheduler APIs, and tamper-evident custody logs.",
    ),
    PolicyExcerpt(
        id="pol-ncsc-cds",
        code="NCSC CDS",
        title="NCSC 5-Layer Cross-Domain Solution & OSCAL Promotion Guidance",
        branch_scope="JOINT",
        clause_code="NCSC CDS §4.2",
        text="Cross-domain assurance packages must strictly exclude unstructured free-text working notes and raw binary attachments, passing allow-listed OSCAL 1.1.2 schema validation with cryptographic signature bindings.",
    ),
]


def _iso(now: datetime, days_delta: int = 0, hours_delta: int = 0) -> str:
    return (now + timedelta(days=days_delta, hours=hours_delta)).strftime("%Y-%m-%dT%H:%M:%SZ")


def _pf(val: str, prov: str, ts: str, note: str = "") -> ProfileField:
    return ProfileField(value=val, provenance=prov, updated_at=ts, source_note=note)


def _sha(text: str) -> str:
    return f"sha256:{hashlib.sha256(text.encode('utf-8')).hexdigest()}"


def build_seed_dataset(now: datetime | None = None) -> dict[str, Any]:
    ref_now = now or datetime.now(timezone.utc)

    users: list[UserPersona] = [
        UserPersona(
            id="usr-vance",
            display_name="Cdre H. Vance RN",
            email="h.vance@mod.gov.uk",
            rank_or_title="Platform Admin · Defence Cyber Director",
            role="ADMIN",
            authorised_branches=["ARMY", "NAVY", "RAF", "CYBER", "SPACE"],
            authorised_compartments=["UK-OFFICIAL", "UK-EYES-ONLY", "LOCSEN-MARITIME", "COMMERCIAL-IN-CONFIDENCE"],
            assigned_system_ids="ALL",
            clearance_sphere="OFFICIAL-SENSITIVE · ALL DOMAINS",
        ),
        UserPersona(
            id="usr-sro-land",
            display_name="Brig H. Sterling",
            email="h.sterling@mod.gov.uk",
            rank_or_title="SRO · Land & Joint Logistics Portfolio",
            role="SRO",
            authorised_branches=["ARMY", "NAVY", "CYBER"],
            authorised_compartments=["UK-OFFICIAL", "UK-EYES-ONLY"],
            assigned_system_ids=["SYS-LAND-01", "SYS-LAND-02", "SYS-AEGIS-01", "SYS-CYBER-01"],
            clearance_sphere="OFFICIAL-SENSITIVE · LAND / JOINT SRO",
        ),
        UserPersona(
            id="usr-sro-maritime",
            display_name="Cdre E. Holloway RN",
            email="e.holloway@mod.gov.uk",
            rank_or_title="SRO · Fleet, Air & Space Integration",
            role="SRO",
            authorised_branches=["NAVY", "RAF", "SPACE"],
            authorised_compartments=["UK-OFFICIAL", "UK-EYES-ONLY", "LOCSEN-MARITIME"],
            assigned_system_ids=["SYS-SEA-01", "SYS-AIR-01", "SYS-SPACE-01"],
            clearance_sphere="OFFICIAL-SENSITIVE · MARITIME / AIR / SPACE SRO",
        ),
        UserPersona(
            id="usr-jenkins",
            display_name="Wg Cdr S. Jenkins RAF",
            email="s.jenkins@mod.gov.uk",
            rank_or_title="1LA Principal Assessor · DAA Assurance Lead",
            role="ASSESSOR_1LA",
            authorised_branches=["ARMY", "NAVY", "RAF", "CYBER", "SPACE"],
            authorised_compartments=["UK-OFFICIAL", "UK-EYES-ONLY", "LOCSEN-MARITIME"],
            assigned_system_ids="ALL",
            clearance_sphere="OFFICIAL-SENSITIVE · 1LA AUDIT AUTHORITY",
        ),
        UserPersona(
            id="usr-cydr",
            display_name="Dr A. Patel",
            email="a.patel@mod.gov.uk",
            rank_or_title="2LA Independent Auditor · CyDR / CySAAS",
            role="AUDITOR_2LA",
            authorised_branches=["ARMY", "NAVY", "RAF", "CYBER", "SPACE"],
            authorised_compartments=["UK-OFFICIAL", "UK-EYES-ONLY", "LOCSEN-MARITIME", "COMMERCIAL-IN-CONFIDENCE"],
            assigned_system_ids="ALL",
            clearance_sphere="OFFICIAL-SENSITIVE · 2LA CyDR / CySAAS",
        ),
        UserPersona(
            id="usr-brooks",
            display_name="Maj R. Brooks",
            email="r.brooks@mod.gov.uk",
            rank_or_title="Delivery Lead · Land & Joint Logistics Systems",
            role="SYSTEM_OWNER",
            authorised_branches=["ARMY", "NAVY"],
            authorised_compartments=["UK-OFFICIAL", "UK-EYES-ONLY"],
            assigned_system_ids=["SYS-LAND-02", "SYS-AEGIS-01", "SYS-LAND-01"],
            clearance_sphere="OFFICIAL-SENSITIVE · DELIVERY TEAM",
        ),
        UserPersona(
            id="usr-reid",
            display_name="Sqn Ldr K. Reid RAF",
            email="k.reid@mod.gov.uk",
            rank_or_title="Delivery Lead · Air & Space Enclaves",
            role="SYSTEM_OWNER",
            authorised_branches=["RAF", "SPACE"],
            authorised_compartments=["UK-OFFICIAL", "UK-EYES-ONLY"],
            assigned_system_ids=["SYS-AIR-01", "SYS-SPACE-01"],
            clearance_sphere="OFFICIAL-SENSITIVE · RAF / SPACE DELIVERY",
        ),
        UserPersona(
            id="usr-davies",
            display_name="WO1 M. Davies",
            email="m.davies@mod.gov.uk",
            rank_or_title="SME Contributor · PKI, Crypto & Endpoint Ops",
            role="SME",
            authorised_branches=["ARMY", "NAVY", "CYBER", "SPACE"],
            authorised_compartments=["UK-OFFICIAL", "UK-EYES-ONLY"],
            assigned_system_ids=["SYS-LAND-02", "SYS-AEGIS-01", "SYS-SPACE-01"],
            clearance_sphere="OFFICIAL-SENSITIVE · SME CONTRIBUTOR",
        ),
    ]

    programmes: list[Programme] = [
        Programme(
            id="PRG-MODCLOUD",
            code="MODCLOUD-OS-LZ",
            name="MODCloud Official-Sensitive Landing Zone",
            branch="JOINT",
            sro_user_id="usr-sro-land",
            description="Accredited sovereign UK GCP/Cloud landing zone providing inherited KMS encryption, WORM SIEM forwarding, UK residency, IAM federation, and multi-zone failover.",
            classification_tier="OFFICIAL-SENSITIVE",
            compartment_tags=["UK-OFFICIAL", "UK-EYES-ONLY"],
            inheritable_control_ids=[
                "Q1.6", "Q2.7", "Q3.9", "Q4.11", "Q6.1", "Q6.2",
                "Q6.6", "Q7.2", "Q7.3", "Q7.7", "Q8.5", "Q8.8", "Q9.10", "Q10.1",
            ],
            soa_status="VALID",
            soa_valid_until=_iso(ref_now, days_delta=215),
            created_at=_iso(ref_now, days_delta=-150),
            updated_at=_iso(ref_now, days_delta=-10),
        ),
        Programme(
            id="PRG-FLEET-T26",
            code="RN-T26-DIGITAL",
            name="Type 26 Digital Maritime Platform",
            branch="NAVY",
            sro_user_id="usr-sro-maritime",
            description="Shared Royal Navy Type 26 combat logistics and shipboard OT gateway assurance baseline.",
            classification_tier="OFFICIAL-SENSITIVE",
            compartment_tags=["UK-OFFICIAL", "UK-EYES-ONLY", "LOCSEN-MARITIME"],
            inheritable_control_ids=[
                "Q1.6", "Q4.10", "Q5.9", "Q6.1", "Q6.6", "Q7.3", "Q8.5", "Q10.1",
            ],
            soa_status="VALID",
            soa_valid_until=_iso(ref_now, days_delta=180),
            created_at=_iso(ref_now, days_delta=-120),
            updated_at=_iso(ref_now, days_delta=-14),
        ),
    ]

    t_recent = _iso(ref_now, days_delta=-2)
    systems: list[SystemRecord] = [
        SystemRecord(
            id="SYS-LAND-02",
            code="CAP-MOD-2026-019",
            programme_id="PRG-MODCLOUD",
            name="Bowman OS Field Logistics Portal",
            branch="ARMY",
            tlb_code="ARMY_CMD",
            tlb_name="Army Command",
            is_joint=False,
            lifecycle_stage="ASSESSOR_REVIEW",
            sro_user_id="usr-sro-land",
            delivery_lead_user_id="usr-brooks",
            classification_tier="OFFICIAL-SENSITIVE",
            compartment_tags=["UK-OFFICIAL", "UK-EYES-ONLY"],
            scoping_tags=["MOD_CLOUD_OS", "TACTICAL_EDGE"],
            active_critical_cves=9,
            description="Divisional logistics & field readiness portal. Classic 'green watermelon' blindspot: high self-attestation contradicted by live CySOC PKI MFA bypasses, 9 critical Tenable CVEs, an expired ITHC, and an architecture-drift stale HLD.",
            profile=CapabilityProfile(
                capability_name=_pf("Bowman OS Field Logistics Portal", "confirmed", t_recent),
                sponsoring_unit=_pf("Field Army CIS & Divisional Support", "confirmed", t_recent),
                operational_purpose=_pf("Real-time divisional supply, ammunition allocation, and tactical fleet readiness reporting.", "confirmed", t_recent),
                platform_environment=_pf("MODCloud OS Landing Zone paired with forward-deployed ruggedised Tactical Edge tablets.", "confirmed", t_recent),
                autonomy_level=_pf("Decision-support analytics with automated resupply routing alerts; no autonomous kinetic control.", "auto-drafted", t_recent, "Drafted by Delivery Co-Pilot"),
                human_oversight=_pf("Brigade Logistics Officer approves all dispatch orders prior to release.", "confirmed", t_recent),
                data_classification=_pf("OFFICIAL-SENSITIVE // UK EYES ONLY", "confirmed", t_recent),
                ddil_and_edge_notes=_pf("Operates across intermittent SATCOM/HF tactical links; requires 72h offline PKI cache and 14d log buffering.", "auto-drafted", t_recent, "Drafted from Field Ops notes"),
                safety_and_hazard_controls=_pf("Data integrity checksums on load-manifest calculations.", "confirmed", t_recent),
                cyber_and_telemetry_controls=_pf("Claimed MOD PKI smartcard MFA and WSUS patching; currently contradicted by CySOC/Tenable alerts.", "confirmed", t_recent),
                test_and_evaluation_plan=_pf("Annual CHECK ITHC required; prior report expired 18 days ago.", "confirmed", t_recent),
                monitoring_and_review_cadence=_pf("Weekly Tenable scans and continuous CySOC SIEM ingestion.", "auto-drafted", t_recent, "Drafted from MODCloud baseline"),
            ),
            last_architecture_change_at=_iso(ref_now, days_delta=-5),  # Causes HLD issued 90d ago to be ARCH_DRIFT_STALE!
            last_telemetry_sync_at=_iso(ref_now, hours_delta=-1),
            created_at=_iso(ref_now, days_delta=-140),
            updated_at=_iso(ref_now, hours_delta=-3),
        ),
        SystemRecord(
            id="SYS-AEGIS-01",
            code="CAP-MOD-2026-041",
            programme_id="PRG-MODCLOUD",
            name="Project Aegis Joint Logistics Portal",
            branch="NAVY",
            tlb_code="DES_DD",
            tlb_name="DE&S / Defence Digital",
            is_joint=True,
            lifecycle_stage="AWAITING_SRO_SIGNOFF",
            sro_user_id="usr-sro-land",
            delivery_lead_user_id="usr-brooks",
            classification_tier="OFFICIAL-SENSITIVE",
            compartment_tags=["UK-OFFICIAL", "UK-EYES-ONLY"],
            scoping_tags=["MOD_CLOUD_OS", "DEVSECOPS_PIPELINE"],
            active_critical_cves=1,
            description="Joint Royal Navy / DE&S maritime & littoral logistics assurance portal running containerised microservices on MODCloud with automated CycloneDX SBOM attestation.",
            profile=CapabilityProfile(
                capability_name=_pf("Project Aegis Joint Logistics Portal", "confirmed", t_recent),
                sponsoring_unit=_pf("Joint Support Digital & Royal Navy Fleet Support", "confirmed", t_recent),
                operational_purpose=_pf("Cross-service maritime stores, harbour resupply coordination, and supplier readiness tracking.", "confirmed", t_recent),
                platform_environment=_pf("MODCloud OS Landing Zone (europe-west2) with signed GitOps container pipelines.", "confirmed", t_recent),
                autonomy_level=_pf("Advisory scheduling and automated anomaly flagging; human approval mandatory for dispatch.", "confirmed", t_recent),
                human_oversight=_pf("Fleet Watchkeeper & Joint Logistics Duty Officer sign-off on all operational dispatches.", "confirmed", t_recent),
                data_classification=_pf("OFFICIAL-SENSITIVE // UK EYES ONLY", "confirmed", t_recent),
                ddil_and_edge_notes=_pf("Shore-hosted with degraded-mode read-only cache exported to harbour patrol terminals.", "confirmed", t_recent),
                safety_and_hazard_controls=_pf("Hazardous materiel manifest rules validated against RN-MAR-07 checks.", "confirmed", t_recent),
                cyber_and_telemetry_controls=_pf("100% MOD PKI MFA verified, Trivy container gates, Cosign signing, CySOC SIEM live <90s lag.", "confirmed", t_recent),
                test_and_evaluation_plan=_pf("CREST ITHC completed with 0 Critical/High findings; annual renewal due in 18 days.", "confirmed", t_recent),
                monitoring_and_review_cadence=_pf("Continuous cATO CI/CD telemetry + quarterly SRO assurance review.", "confirmed", t_recent),
            ),
            last_architecture_change_at=_iso(ref_now, days_delta=-95),
            last_telemetry_sync_at=_iso(ref_now, hours_delta=-1),
            created_at=_iso(ref_now, days_delta=-180),
            updated_at=_iso(ref_now, hours_delta=-5),
        ),
        SystemRecord(
            id="SYS-LAND-01",
            code="CAP-MOD-2026-011",
            programme_id=None,
            name="Tactical Fires Command Gateway",
            branch="ARMY",
            tlb_code="ARMY_CMD",
            tlb_name="Army Command",
            is_joint=False,
            lifecycle_stage="ASSURED_LIVE",
            sro_user_id="usr-sro-land",
            delivery_lead_user_id="usr-brooks",
            classification_tier="OFFICIAL-SENSITIVE",
            compartment_tags=["UK-OFFICIAL", "UK-EYES-ONLY"],
            scoping_tags=["TACTICAL_EDGE", "CROSS_DOMAIN_DIODE"],
            active_critical_cves=1,
            description="Field artillery fire-support coordination gateway operating over tactical edge links with NCSC-assured hardware cross-domain diode.",
            profile=CapabilityProfile(
                capability_name=_pf("Tactical Fires Command Gateway", "confirmed", t_recent),
                sponsoring_unit=_pf("Royal Artillery Tactical Digital Systems", "confirmed", t_recent),
                operational_purpose=_pf("Fire-support coordination and target-deconfliction message brokering.", "confirmed", t_recent),
                platform_environment=_pf("Ruggedised field servers bridged via NCSC CAPS hardware data diode.", "confirmed", t_recent),
                autonomy_level=_pf("Deterministic message validation only; zero autonomous firing authority.", "confirmed", t_recent),
                human_oversight=_pf("Battery Commander positive confirmation required for every mission packet.", "confirmed", t_recent),
                data_classification=_pf("OFFICIAL-SENSITIVE // UK EYES ONLY", "confirmed", t_recent),
                ddil_and_edge_notes=_pf("Store-and-forward ring buffer retains 21 days of logs across RF jamming events.", "confirmed", t_recent),
                safety_and_hazard_controls=_pf("Hardware abort latch and dual-path coordinate CRC verification (LCSA-04).", "confirmed", t_recent),
                cyber_and_telemetry_controls=_pf("CAPS diode #UKD-41902, hardware TPM 2.0 boot, zeroise verified <35s.", "confirmed", t_recent),
                test_and_evaluation_plan=_pf("Annual CHECK ITHC passed with zero critical findings.", "confirmed", t_recent),
                monitoring_and_review_cadence=_pf("Quarterly health checks & post-exercise CySOC replay audit.", "confirmed", t_recent),
            ),
            last_architecture_change_at=_iso(ref_now, days_delta=-120),
            last_telemetry_sync_at=_iso(ref_now, hours_delta=-2),
            created_at=_iso(ref_now, days_delta=-220),
            updated_at=_iso(ref_now, days_delta=-8),
        ),
        SystemRecord(
            id="SYS-AIR-01",
            code="CAP-MOD-2026-027",
            programme_id=None,
            name="Typhoon Mission Planning OS Node",
            branch="RAF",
            tlb_code="AIR_CMD",
            tlb_name="Air Command",
            is_joint=False,
            lifecycle_stage="REMEDIATION_LOOP",
            sro_user_id="usr-sro-maritime",
            delivery_lead_user_id="usr-reid",
            classification_tier="OFFICIAL-SENSITIVE",
            compartment_tags=["UK-OFFICIAL", "UK-EYES-ONLY"],
            scoping_tags=["AIRGAPPED_CRYPTO", "CROSS_DOMAIN_DIODE"],
            active_critical_cves=3,
            description="Airborne mission data preparation enclave with offline cryptographic fill and hardware cross-domain diode; currently addressing 1LA Assessor remediation tasks.",
            profile=CapabilityProfile(
                capability_name=_pf("Typhoon Mission Planning OS Node", "confirmed", t_recent),
                sponsoring_unit=_pf("RAF Air Command Combat Air Digital", "confirmed", t_recent),
                operational_purpose=_pf("Pre-sortie route planning, threat overlay packaging, and airworthiness mission cartridge prep.", "confirmed", t_recent),
                platform_environment=_pf("Airgapped RAF station enclave with NCSC CAPS hardware diode #UKD-88412.", "confirmed", t_recent),
                autonomy_level=_pf("Route optimization recommendations; pilot & mission commander validate all waypoints.", "confirmed", t_recent),
                human_oversight=_pf("Release to Service (RTS) Squadron Leader sign-off before cartridge transfer.", "confirmed", t_recent),
                data_classification=_pf("OFFICIAL-SENSITIVE // UK EYES ONLY", "confirmed", t_recent),
                ddil_and_edge_notes=_pf("Fully airgapped enclave; offline patch media verified on clean staging station.", "confirmed", t_recent),
                safety_and_hazard_controls=_pf("Cryptographic integrity hash checked on mission data loader pre-flight.", "confirmed", t_recent),
                cyber_and_telemetry_controls=_pf("3 Critical CVEs awaiting offline patch media burn; hardware diode verified.", "confirmed", t_recent),
                test_and_evaluation_plan=_pf("ITHC valid; offline patch remediation re-scan booked.", "confirmed", t_recent),
                monitoring_and_review_cadence=_pf("Weekly offline SIEM export and monthly airworthiness currency review.", "confirmed", t_recent),
            ),
            last_architecture_change_at=_iso(ref_now, days_delta=-70),
            last_telemetry_sync_at=_iso(ref_now, hours_delta=-2),
            created_at=_iso(ref_now, days_delta=-190),
            updated_at=_iso(ref_now, days_delta=-1),
        ),
        SystemRecord(
            id="SYS-SEA-01",
            code="CAP-MOD-2026-033",
            programme_id="PRG-FLEET-T26",
            name="Type 26 Combat Logistics & Fleet Twin",
            branch="NAVY",
            tlb_code="NAVY_CMD",
            tlb_name="Navy Command",
            is_joint=False,
            lifecycle_stage="ASSURED_LIVE",
            sro_user_id="usr-sro-maritime",
            delivery_lead_user_id="usr-brooks",
            classification_tier="OFFICIAL-SENSITIVE",
            compartment_tags=["UK-OFFICIAL", "UK-EYES-ONLY", "LOCSEN-MARITIME"],
            scoping_tags=["MOD_CLOUD_OS", "LEGACY_SCADA", "DEVSECOPS_PIPELINE"],
            active_critical_cves=2,
            description="Maritime platform digital twin bridging MODCloud analytics with shipboard marine machinery OT telemetry via unidirectional gateway.",
            profile=CapabilityProfile(
                capability_name=_pf("Type 26 Combat Logistics & Fleet Twin", "confirmed", t_recent),
                sponsoring_unit=_pf("Royal Navy Fleet Engineering & DE&S Ships", "confirmed", t_recent),
                operational_purpose=_pf("Predictive propulsion maintenance and spares logistics across Type 26 frigates.", "confirmed", t_recent),
                platform_environment=_pf("MODCloud analytics receiving one-way telemetry from shipboard OT sensors.", "confirmed", t_recent),
                autonomy_level=_pf("Predictive maintenance forecasting; no write path back to shipboard OT controls.", "confirmed", t_recent),
                human_oversight=_pf("Marine Engineering Officer reviews all maintenance advisories.", "confirmed", t_recent),
                data_classification=_pf("OFFICIAL-SENSITIVE // LOCSEN-MARITIME", "confirmed", t_recent),
                ddil_and_edge_notes=_pf("Shipboard buffer stores 30d telemetry during EMCON / satellite denial.", "confirmed", t_recent),
                safety_and_hazard_controls=_pf("Physical unidirectional optical diode prevents shore-to-ship OT command injection.", "confirmed", t_recent),
                cyber_and_telemetry_controls=_pf("Purdue Level 3.5 DMZ, passive OT asset fingerprinting, signed containers.", "confirmed", t_recent),
                test_and_evaluation_plan=_pf("CHECK ITHC + OT passive assessment passed.", "confirmed", t_recent),
                monitoring_and_review_cadence=_pf("Continuous CySOC + quarterly Fleet Cyber Assurance board.", "confirmed", t_recent),
            ),
            last_architecture_change_at=_iso(ref_now, days_delta=-100),
            last_telemetry_sync_at=_iso(ref_now, hours_delta=-1),
            created_at=_iso(ref_now, days_delta=-200),
            updated_at=_iso(ref_now, days_delta=-4),
        ),
        SystemRecord(
            id="SYS-SPACE-01",
            code="CAP-MOD-2026-052",
            programme_id=None,
            name="Skynet Ground Segment Telemetry Hub",
            branch="SPACE",
            tlb_code="STRATCOM",
            tlb_name="UK Strategic Command",
            is_joint=False,
            lifecycle_stage="SUBMITTED_SNAPSHOT",
            sro_user_id="usr-sro-maritime",
            delivery_lead_user_id="usr-reid",
            classification_tier="OFFICIAL-SENSITIVE",
            compartment_tags=["UK-OFFICIAL", "UK-EYES-ONLY"],
            scoping_tags=["CROSS_DOMAIN_DIODE", "AIRGAPPED_CRYPTO"],
            active_critical_cves=4,
            description="UK Space Command ground station telemetry aggregation and cross-domain command forwarding enclave; submitted for 1LA/2LA review with active break-glass alert.",
            profile=CapabilityProfile(
                capability_name=_pf("Skynet Ground Segment Telemetry Hub", "confirmed", t_recent),
                sponsoring_unit=_pf("UK Space Command Ground Operations", "confirmed", t_recent),
                operational_purpose=_pf("Satellite TT&C health aggregation, link scheduling, and anomaly telemetry routing.", "confirmed", t_recent),
                platform_environment=_pf("Airgapped sovereign ground station enclave with hardware diode egress.", "confirmed", t_recent),
                autonomy_level=_pf("Automated RF interference detection; operator executes orbital/link commands.", "auto-drafted", t_recent, "Drafted by Co-Pilot"),
                human_oversight=_pf("Space Operations Director dual-key authorization for critical link changes.", "confirmed", t_recent),
                data_classification=_pf("OFFICIAL-SENSITIVE // UK EYES ONLY", "confirmed", t_recent),
                ddil_and_edge_notes=_pf("Dedicated sovereign optical backhaul with offline failover console.", "confirmed", t_recent),
                safety_and_hazard_controls=_pf("Dual-person cryptographic key fill SOP awaiting DAA countersignature.", "confirmed", t_recent),
                cyber_and_telemetry_controls=_pf("Hardware PKI enforced on operator consoles; 2 break-glass scheduler API events flagged.", "confirmed", t_recent),
                test_and_evaluation_plan=_pf("ITHC valid; RBC open for key-fill ledger formalisation.", "confirmed", t_recent),
                monitoring_and_review_cadence=_pf("24/7 CySOC Space Watch integration.", "confirmed", t_recent),
            ),
            last_architecture_change_at=_iso(ref_now, days_delta=-80),
            last_telemetry_sync_at=_iso(ref_now, hours_delta=-1),
            created_at=_iso(ref_now, days_delta=-160),
            updated_at=_iso(ref_now, days_delta=-1),
        ),
        SystemRecord(
            id="SYS-CYBER-01",
            code="CAP-MOD-2026-008",
            programme_id="PRG-MODCLOUD",
            name="CySOC Federated Cross-Domain Guard",
            branch="CYBER",
            tlb_code="STRATCOM",
            tlb_name="UK Strategic Command",
            is_joint=True,
            lifecycle_stage="ASSURED_LIVE",
            sro_user_id="usr-sro-land",
            delivery_lead_user_id="usr-brooks",
            classification_tier="OFFICIAL-SENSITIVE",
            compartment_tags=["UK-OFFICIAL", "UK-EYES-ONLY"],
            scoping_tags=["MOD_CLOUD_OS", "CROSS_DOMAIN_DIODE", "DEVSECOPS_PIPELINE"],
            active_critical_cves=0,
            description="Sovereign defensive cyber telemetry broker ingesting multi-domain SIEM, EDR, and Tenable feeds with strict OSCAL allow-list validation. Gold-standard SbD benchmark.",
            profile=CapabilityProfile(
                capability_name=_pf("CySOC Federated Cross-Domain Guard", "confirmed", t_recent),
                sponsoring_unit=_pf("UKStratCom Cyber & Specialist Operations", "confirmed", t_recent),
                operational_purpose=_pf("Real-time multi-domain security telemetry ingestion, schema sanitization, and alert brokering.", "confirmed", t_recent),
                platform_environment=_pf("MODCloud OS Landing Zone with NCSC-assured content guards and strict mTLS mesh.", "confirmed", t_recent),
                autonomy_level=_pf("Automated schema quarantine and host-isolation recommendations (<15m SLA).", "confirmed", t_recent),
                human_oversight=_pf("CySOC Duty Watch Officer authorizes active containment actions.", "confirmed", t_recent),
                data_classification=_pf("OFFICIAL-SENSITIVE // UK EYES ONLY", "confirmed", t_recent),
                ddil_and_edge_notes=_pf("Multi-zone active-active HA across UK regions with zero message drop.", "confirmed", t_recent),
                safety_and_hazard_controls=_pf("Rate-limiting circuit breakers prevent telemetry storm saturation.", "confirmed", t_recent),
                cyber_and_telemetry_controls=_pf("0 Critical CVEs, 100% PKI MFA, 100% Cosign/SBOM pipeline verification.", "confirmed", t_recent),
                test_and_evaluation_plan=_pf("Continuous purple-team validation + fresh CHECK ITHC.", "confirmed", t_recent),
                monitoring_and_review_cadence=_pf("24/7 continuous cATO telemetry with automated drift alerting.", "confirmed", t_recent),
            ),
            last_architecture_change_at=_iso(ref_now, days_delta=-110),
            last_telemetry_sync_at=_iso(ref_now, hours_delta=0),
            created_at=_iso(ref_now, days_delta=-240),
            updated_at=_iso(ref_now, hours_delta=-2),
        ),
    ]

    prog_map = {p.id: p for p in programmes}

    # Build realistic deterministic responses across all 7 systems x 108 controls
    # Tuned so each system lands in an insightful quadrant & tells a clear operational story
    system_profiles_tuning: dict[str, tuple[float, float, float]] = {
        # (compliant_ratio, partial_ratio, approved_ratio)
        "SYS-LAND-02": (0.86, 0.08, 0.55),   # High self-attestation (~88%), low verified due to contradictions & stale docs!
        "SYS-AEGIS-01": (0.84, 0.12, 0.80),  # Strong near-ready joint capability
        "SYS-LAND-01": (0.90, 0.08, 0.88),   # Assured live
        "SYS-AIR-01": (0.68, 0.20, 0.65),    # Remediation loop
        "SYS-SEA-01": (0.88, 0.08, 0.85),    # Assured live with Fleet inheritance
        "SYS-SPACE-01": (0.76, 0.14, 0.58),  # Submitted snapshot with blindspot risk (4 CVEs)
        "SYS-CYBER-01": (0.96, 0.04, 0.95),  # Benchmark Gold
    }

    responses: list[ControlResponse] = []
    for sys in systems:
        prog = prog_map.get(sys.programme_id) if sys.programme_id else None
        comp_cut, part_cut, appr_cut = system_profiles_tuning[sys.id]
        for idx, ctrl in enumerate(CONTROLS):
            scope_state, scope_reason = evaluate_control_scope(ctrl, sys.scoping_tags, prog)
            if scope_state == "AUTO_NOT_APPLICABLE":
                responses.append(
                    ControlResponse(
                        system_id=sys.id,
                        control_id=ctrl.id,
                        scope_state=scope_state,
                        scope_reason=scope_reason,
                        claim_status="UNANSWERED",
                        provenance="empty",
                        updated_at=_iso(ref_now, days_delta=-5),
                    )
                )
                continue

            if scope_state == "INHERITED_VERIFIED":
                responses.append(
                    ControlResponse(
                        system_id=sys.id,
                        control_id=ctrl.id,
                        scope_state=scope_state,
                        scope_reason=scope_reason,
                        claim_status="COMPLIANT",
                        answer_text=f"Automatically inherited from accredited parent programme {prog.name} ({prog.code}). Shared controls & evidence verified through {prog.soa_valid_until[:10]}.",
                        provenance="confirmed",
                        source_note=f"Inherited from {prog.code}",
                        assessor_verdict="APPROVED",
                        audited_by="Wg Cdr S. Jenkins RAF",
                        audited_at=_iso(ref_now, days_delta=-12),
                        updated_by="System Inheritance Engine",
                        updated_at=_iso(ref_now, days_delta=-12),
                    )
                )
                continue

            # Deterministic pseudo-hash bucket in [0, 1)
            h = int(hashlib.md5(f"{sys.id}:{ctrl.id}".encode()).hexdigest()[:8], 16) / 0xFFFFFFFF
            if h < comp_cut:
                claim = "COMPLIANT"
                prov = "auto-drafted" if (sys.id == "SYS-LAND-02" and idx % 9 == 0) else "confirmed"
                ans = f"Implemented per {ctrl.reference}. Verified against system baseline and operational procedures."
            elif h < comp_cut + part_cut:
                claim = "PARTIAL"
                prov = "confirmed"
                ans = f"Partially implemented under {ctrl.reference}; remaining evidence scheduled for current sprint."
            else:
                claim = "NON_COMPLIANT" if idx % 2 == 0 else "UNANSWERED"
                prov = "confirmed" if claim == "NON_COMPLIANT" else "empty"
                ans = f"Gap identified against {ctrl.reference}; remediation plan in progress." if claim == "NON_COMPLIANT" else ""

            verdict = "APPROVED" if (claim == "COMPLIANT" and h < appr_cut) else "PENDING"
            responses.append(
                ControlResponse(
                    system_id=sys.id,
                    control_id=ctrl.id,
                    scope_state=scope_state,
                    scope_reason=scope_reason,
                    claim_status=claim,
                    answer_text=ans,
                    provenance=prov,
                    local_working_note=(
                        f"Internal 1LA team note for {ctrl.id}: double-check firewall ticket #CAB-441 before external audit."
                        if idx % 15 == 0
                        else ""
                    ),
                    assessor_verdict=verdict,
                    audited_by="Wg Cdr S. Jenkins RAF" if verdict == "APPROVED" else None,
                    audited_at=_iso(ref_now, days_delta=-7) if verdict == "APPROVED" else None,
                    updated_by="Maj R. Brooks" if sys.delivery_lead_user_id == "usr-brooks" else "Sqn Ldr K. Reid RAF",
                    updated_at=_iso(ref_now, days_delta=-3),
                )
            )

    # Apply hand-crafted hero overrides for dramatic, realistic demonstrations
    resp_lookup = {(r.system_id, r.control_id): r for r in responses}

    def _override(sid: str, cid: str, **kwargs: Any) -> None:
        r = resp_lookup.get((sid, cid))
        if r:
            for k, v in kwargs.items():
                setattr(r, k, v)

    _override(
        "SYS-LAND-02", "Q3.4",
        claim_status="COMPLIANT",
        provenance="confirmed",
        answer_text="MOD PKI smartcard GPO deployed across Bowman OS Field Portal domain controllers; legacy password auth believed disabled.",
        local_working_note="1LA Working Note (STRIP ON EXPORT): Field brigade requested temporary NTLM fallback during Ex Iron Storm — need WO1 Davies to confirm removal.",
        delegated_to_user_id="usr-davies",
        delegation_due_at=_iso(ref_now, days_delta=4),
        delegation_note="Verify conditional access legacy-token block across field portal controllers and collect IdP audit screenshot.",
        assessor_verdict="DISCREPANCY_FLAGGED",
        assessor_note="Contradicted by CySOC IdP telemetry showing 47 non-PKI NTLM logins in last 72h.",
        audited_by="Wg Cdr S. Jenkins RAF",
        audited_at=_iso(ref_now, days_delta=-1),
    )
    _override(
        "SYS-LAND-02", "Q5.2",
        claim_status="COMPLIANT",
        provenance="auto-drafted",
        source_note="Auto-drafted from WSUS November log — unconfirmed by owner",
        answer_text="Monthly WSUS baseline patch cycle completed; critical patches deployed to central portal servers.",
        delegated_to_user_id="usr-davies",
        delegation_due_at=_iso(ref_now, days_delta=3),
        delegation_note="Confirm emergency OpenSSL & Windows Kernel CVE patching across all 14 field portal hosts.",
        assessor_verdict="DISCREPANCY_FLAGGED",
        assessor_note="Tenable.sc reports 9 Critical CVEs unpatched for 38 days (JSP 604 SLA is 14 days).",
        audited_by="Wg Cdr S. Jenkins RAF",
        audited_at=_iso(ref_now, days_delta=-1),
    )
    _override(
        "SYS-LAND-02", "Q1.9",
        claim_status="PARTIAL",
        provenance="confirmed",
        answer_text="Prior CHECK ITHC completed 12+ months ago; re-test booking raised for Q1.",
        assessor_verdict="DISCREPANCY_FLAGGED",
        assessor_note="Uploaded ITHC report is EXPIRED (-18 days) and predates Tactical Edge deployment.",
        audited_by="Wg Cdr S. Jenkins RAF",
        audited_at=_iso(ref_now, days_delta=-1),
    )
    _override(
        "SYS-AIR-01", "Q5.2",
        claim_status="PARTIAL",
        provenance="confirmed",
        answer_text="3 Critical CVEs isolated on airgapped mission workstation pending clean offline media transfer.",
        assessor_verdict="PENDING",
    )
    _override(
        "SYS-SPACE-01", "Q3.4",
        claim_status="COMPLIANT",
        provenance="confirmed",
        answer_text="Smartcard authentication enforced on operator consoles; scheduler service tokens under review.",
        delegated_to_user_id="usr-davies",
        delegation_due_at=_iso(ref_now, days_delta=5),
        delegation_note="Audit Skynet ground-link scheduler API tokens for non-PKI break-glass usage.",
        assessor_verdict="PENDING",
    )
    _override(
        "SYS-SPACE-01", "Q6.4",
        claim_status="NON_COMPLIANT",
        provenance="confirmed",
        answer_text="Dual-person key fill ledger operating manually; awaits DAA countersignature on revised SOP.",
        assessor_verdict="DISCREPANCY_FLAGGED",
        assessor_note="Requires SRO-signed time-bound Risk Balance Case before SoA issuance.",
        audited_by="Wg Cdr S. Jenkins RAF",
        audited_at=_iso(ref_now, days_delta=-1),
    )

    # Evidence Documents (covering CURRENT, EXPIRING_SOON, EXPIRED, and ARCH_DRIFT_STALE!)
    def _make_doc(
        doc_id: str,
        sys_id: str | None,
        prog_id: str | None,
        doc_type: str,
        title: str,
        version: str,
        filename: str,
        issued_days: int,
        expires_days: int,
        gap_score: int,
        body_sections: list[tuple[int, str, str, str]],
        gaps: list[DocumentGapFinding],
        uploaded_by: str = "Maj R. Brooks",
    ) -> EvidenceDocument:
        full_text = "\n\n".join(s[3] for s in body_sections)
        chunks = [
            DocumentChunk(
                id=f"{doc_id}-chk-{i+1}",
                document_id=doc_id,
                chunk_index=i,
                page_number=pg,
                section_heading=hdr,
                clause_code=code,
                content=txt,
            )
            for i, (pg, hdr, code, txt) in enumerate(body_sections)
        ]
        return EvidenceDocument(
            id=doc_id,
            system_id=sys_id,
            programme_id=prog_id,
            doc_type=doc_type,  # type: ignore[arg-type]
            title=title,
            version=version,
            filename=filename,
            mime_type="application/pdf" if filename.endswith(".pdf") else "application/json",
            sha256=_sha(full_text),
            issued_at=_iso(ref_now, days_delta=issued_days),
            expires_at=_iso(ref_now, days_delta=expires_days),
            gap_score=gap_score,
            gap_findings=gaps,
            chunks=chunks,
            uploaded_by=uploaded_by,
            uploaded_at=_iso(ref_now, days_delta=max(issued_days, -30)),
        )

    documents: list[EvidenceDocument] = [
        # Shared Programme Evidence (inherited by child systems of MODCloud!)
        _make_doc(
            "DOC-PRG-001", None, "PRG-MODCLOUD", "HLD",
            "MODCloud Official-Sensitive Landing Zone Reference Architecture", "3.2",
            "MODCloud-OS-LZ-HLD-v3.2.pdf", -90, 275, 96,
            [
                (4, "UK Sovereign Residency & CMEK", "MOD-CLD-4.1", "All Cloud SQL, Cloud Storage, and Vertex AI workloads run exclusively in europe-west2 (London) inside a VPC Service Controls perimeter encrypted with 90-day rotating Cloud KMS CMEK."),
                (12, "Shared SIEM & Audit Pipeline", "MOD-CLD-7.2", "Cloud Audit Logs and VPC Flow Logs stream continuously to CySOC SIEM in under 90 seconds with 12-month immutable WORM retention."),
            ],
            [], "Cdre H. Vance RN",
        ),
        # SYS-LAND-02 (Bowman OS): ARCH_DRIFT_STALE HLD + EXPIRED ITHC + Partial DPIA!
        _make_doc(
            "DOC-LAND02-HLD", "SYS-LAND-02", None, "HLD",
            "Bowman OS Field Portal High-Level Design", "1.4",
            "Bowman-OS-Portal-HLD-v1.4.pdf", -92, 180, 54,
            [
                (3, "System Boundary & Enclave Topology", "HLD §2.1", "Bowman OS Field Logistics Portal hosts web and API tiers inside MODCloud OS Landing Zone with centralised domain controllers for headquarters access."),
                (9, "Authentication & Session Design", "HLD §4.3", "Headquarters users authenticate via MOD PKI smartcards. Legacy NTLM fallback was retained in Appendix B for legacy logistics terminals pending migration."),
                (14, "Logging & Monitoring", "HLD §6.1", "Central portal servers forward syslog events to CySOC every 5 minutes. Disconnected tactical tablets are not covered in this revision."),
            ],
            [
                DocumentGapFinding(
                    control_id="Q3.4",
                    control_title="PKI Smartcard & Hardware MFA Enforcement",
                    policy_reference="JSP 604 §4.3",
                    status="CONTRADICTORY",
                    severity="CRITICAL",
                    summary="HLD §4.3 (Page 9) explicitly retains legacy NTLM password fallback, directly contradicting self-attested COMPLIANT claim and explaining 47 CySOC MFA bypass alerts.",
                    cited_page=9,
                    cited_section="HLD §4.3 — Authentication & Session Design",
                    recommendation="Remove NTLM fallback from portal IdP conditional access policy and reissue HLD v2.0 with PKI-only enforcement diagram.",
                ),
                DocumentGapFinding(
                    control_id="Q7.6",
                    control_title="Disconnected Edge Store-and-Forward Logs",
                    policy_reference="JSP 604 Tac-Log",
                    status="MISSING",
                    severity="HIGH",
                    summary="HLD §6.1 (Page 14) predates the TACTICAL_EDGE architecture change and explicitly omits disconnected tablet buffering and 72h offline PKI cache design.",
                    cited_page=14,
                    cited_section="HLD §6.1 — Logging & Monitoring",
                    recommendation="Add Tactical Edge DDIL telemetry buffering (>=14d) and zeroisation architecture addendum.",
                ),
            ],
        ),
        _make_doc(
            "DOC-LAND02-ITHC", "SYS-LAND-02", None, "ITHC",
            "Bowman OS Annual CHECK IT Health Check Report", "2025.11",
            "Bowman-OS-CHECK-ITHC-2025.pdf", -383, -18, 38,
            [
                (2, "Executive Penetration Test Summary", "ITHC §1.0", "CHECK assessment conducted November 2025 identified 2 High and 4 Medium findings across web tier and Windows Server patch cadence."),
                (18, "Remediation Retest Status", "ITHC §5.2", "Web XSS mitigated; Windows WSUS patch lag remained partially open at close of testing."),
            ],
            [
                DocumentGapFinding(
                    control_id="Q1.9",
                    control_title="Penetration Test Remediation Tracking",
                    policy_reference="JSP 604 §5.3",
                    status="MISSING",
                    severity="CRITICAL",
                    summary="ITHC report expired 18 days ago (exceeding 12-month JSP 604 maximum validity) and does not cover newly added Tactical Edge nodes.",
                    cited_page=2,
                    cited_section="ITHC §1.0 — Executive Summary",
                    recommendation="Commission emergency CHECK ITHC covering MODCloud + Tactical Edge scope and close 9 Tenable Critical CVEs prior to retest.",
                ),
            ],
        ),
        _make_doc(
            "DOC-LAND02-DR", "SYS-LAND-02", None, "DR_PLAN",
            "Bowman OS Backup & Degraded Mode Continuity Plan", "1.1",
            "Bowman-OS-DR-Plan-v1.1.pdf", -120, 245, 78,
            [
                (5, "Immutable Backup Schedule", "DR §3.2", "Daily snapshots stored in immutable WORM Cloud Storage bucket with separate KMS admin custody. Last restore drill executed 115 days ago."),
            ],
            [
                DocumentGapFinding(
                    control_id="Q9.3",
                    control_title="Quarterly Backup Restoration Testing",
                    policy_reference="JSP 604 §7.2",
                    status="PARTIAL",
                    severity="MEDIUM",
                    summary="DR §3.2 (Page 5) shows last backup restoration test was 115 days ago, exceeding the 90-day quarterly testing cadence.",
                    cited_page=5,
                    cited_section="DR §3.2 — Immutable Backup Schedule",
                    recommendation="Execute and log a verified bare-metal/workload restore drill this sprint.",
                ),
            ],
        ),
        # SYS-AEGIS-01 (Project Aegis): Strong docs + 1 EXPIRING_SOON ITHC (18 days) + CycloneDX SBOM
        _make_doc(
            "DOC-AEGIS-HLD", "SYS-AEGIS-01", None, "HLD",
            "Project Aegis Joint Logistics Architecture HLD", "2.4",
            "Project-Aegis-HLD-v2.4.pdf", -60, 305, 94,
            [
                (4, "Zero-Trust Service Mesh & IAM", "HLD §3.1", "All interactive users authenticate via Defence Gateway MOD PKI MFA. Microservices enforce SPIFFE mTLS across east-west traffic on MODCloud."),
                (11, "Harbour DDIL Cache & RN-MAR-07 Controls", "HLD §5.4", "Read-only encrypted harbour cache maintains continuity during shore link interruption and enforces RN-MAR-07 watchkeeper confirmation."),
            ],
            [],
        ),
        _make_doc(
            "DOC-AEGIS-ITHC", "SYS-AEGIS-01", None, "ITHC",
            "Project Aegis CREST IT Health Check", "2025.12",
            "Project-Aegis-CREST-ITHC.pdf", -347, 18, 88,
            [
                (3, "Test Scope & Findings", "ITHC §2.0", "0 Critical, 0 High, 2 Low findings across API gateway, container registry, and RBAC isolation. All findings verified remediated."),
            ],
            [
                DocumentGapFinding(
                    control_id="Q1.9",
                    control_title="Penetration Test Remediation Tracking",
                    policy_reference="JSP 604 §5.3",
                    status="PARTIAL",
                    severity="MEDIUM",
                    summary="Current CREST ITHC expires in 18 days; renewal booking confirmation required to prevent SoA lapse.",
                    cited_page=3,
                    cited_section="ITHC §2.0 — Test Scope & Findings",
                    recommendation="Upload booked annual CREST ITHC engagement letter before expiry.",
                ),
            ],
        ),
        _make_doc(
            "DOC-AEGIS-SBOM", "SYS-AEGIS-01", None, "SBOM",
            "Project Aegis Release v4.2 CycloneDX 1.6 SBOM", "4.2",
            "aegis-portal-v4.2.cdx.json", -6, 24, 96,
            [
                (1, "CycloneDX 1.6 Bill of Materials", "ISN-2025-02", "bomFormat: CycloneDX 1.6 | 148 signed components | 0 Critical CVEs, 1 Medium dependency CVE tracked | Signed via Cosign."),
            ],
            [],
        ),
        _make_doc(
            "DOC-AEGIS-DPIA", "SYS-AEGIS-01", None, "DPIA",
            "Project Aegis Data Protection & Official-Sensitive DPIA", "1.3",
            "Project-Aegis-DPIA-v1.3.pdf", -85, 280, 92,
            [
                (2, "Lawful Basis & UK Residency", "DPIA §2.1", "Data holdings restricted to UK sovereign europe-west2 under DPA 2018 Part 3 with automated 7-year retention schedule."),
            ],
            [],
        ),
        _make_doc(
            "DOC-AEGIS-DR", "SYS-AEGIS-01", None, "DR_PLAN",
            "Project Aegis Resilience & CySOC Incident Playbook", "2.0",
            "Project-Aegis-DR-IR-v2.0.pdf", -40, 325, 95,
            [
                (6, "Quarterly Restore Verification", "DR §4.1", "Multi-zone failover and immutable backup restore verified 22 days ago within 18-minute RTO."),
            ],
            [],
        ),
        # SYS-AIR-01, SYS-SPACE-01, SYS-SEA-01, SYS-LAND-01, SYS-CYBER-01 docs
        _make_doc(
            "DOC-AIR01-HLD", "SYS-AIR-01", None, "HLD",
            "Typhoon Mission Planning Enclave HLD & Diode ICD", "3.0",
            "Typhoon-MP-HLD-v3.0.pdf", -55, 310, 86,
            [
                (5, "Hardware Cross-Domain Diode", "ICD §3.1", "NCSC CAPS diode #UKD-88412 enforces physical unidirectional transfer with strict XML schema validation."),
            ],
            [], "Sqn Ldr K. Reid RAF",
        ),
        _make_doc(
            "DOC-AIR01-ITHC", "SYS-AIR-01", None, "ITHC",
            "Typhoon Airgapped Enclave ITHC", "2026.06",
            "Typhoon-ITHC-2026.pdf", -160, 205, 76,
            [
                (7, "Offline Patch Media Cadence", "ITHC §4.2", "3 Critical workstation CVEs observed pending offline media burn and clean-room verification."),
            ],
            [
                DocumentGapFinding(
                    control_id="Q5.2",
                    control_title="Tenable Critical & High Vulnerability Patch SLA",
                    policy_reference="JSP 604 §5.1",
                    status="PARTIAL",
                    severity="HIGH",
                    summary="3 Critical CVEs aged 19 days exceed 14-day SLA while awaiting offline patch media.",
                    cited_page=7,
                    cited_section="ITHC §4.2 — Offline Patch Media Cadence",
                    recommendation="Complete offline patch media burn and upload signed verification scan.",
                ),
            ], "Sqn Ldr K. Reid RAF",
        ),
        _make_doc(
            "DOC-SPC01-HLD", "SYS-SPACE-01", None, "HLD",
            "Skynet Ground Segment Telemetry Architecture", "1.9",
            "Skynet-GS-HLD-v1.9.pdf", -45, 320, 74,
            [
                (8, "Crypto Key Fill & Scheduler API", "HLD §5.2", "Ground-link scheduler executes automated orbital pass jobs; break-glass API account documented without hardware token binding."),
            ],
            [
                DocumentGapFinding(
                    control_id="Q3.4",
                    control_title="PKI Smartcard & Hardware MFA Enforcement",
                    policy_reference="JSP 604 §4.3",
                    status="CONTRADICTORY",
                    severity="HIGH",
                    summary="HLD §5.2 reveals break-glass scheduler API bypasses hardware PKI assertion, matching CySOC alert TEL-003.",
                    cited_page=8,
                    cited_section="HLD §5.2 — Crypto Key Fill & Scheduler API",
                    recommendation="Migrate ground-link scheduler to SPIFFE/mTLS or HSM-backed client certificate.",
                ),
            ], "Sqn Ldr K. Reid RAF",
        ),
        _make_doc(
            "DOC-SEA01-HLD", "SYS-SEA-01", None, "HLD",
            "Type 26 Fleet Twin Unidirectional OT Gateway HLD", "2.1",
            "T26-FleetTwin-HLD-v2.1.pdf", -65, 300, 93,
            [(4, "Purdue Level 3.5 Optical Diode", "HLD §3.2", "Unidirectional optical gateway isolates shipboard machinery OT from shore analytics.")],
            [],
        ),
        _make_doc(
            "DOC-CYB01-HLD", "SYS-CYBER-01", None, "HLD",
            "CySOC Federated Guard Security Architecture", "4.0",
            "CySOC-Guard-HLD-v4.0.pdf", -30, 335, 98,
            [(3, "NCSC 5-Layer Content Inspection", "HLD §2.1", "Protocol break, multi-engine AV/CDR, Ed25519 signature check, and strict OSCAL 1.1.2 schema validator active.")],
            [],
        ),
    ]

    # Live CySOC / Tenable Telemetry Alerts
    telemetry_alerts: list[TelemetryAlert] = [
        TelemetryAlert(
            id="TEL-001",
            system_id="SYS-LAND-02",
            control_id="Q3.4",
            source="CYSOC_SIEM",
            severity="CRITICAL",
            finding_title="PKI MFA Bypass Detected on Field Portal",
            telemetry_detail="CySOC IdP telemetry observed 47 interactive logins over the past 72 hours using legacy NTLM username/password fallback without MOD PKI smartcard or FIDO2 assertion, directly contradicting self-attested COMPLIANT status.",
            observed_value="68% PKI MFA coverage (47 NTLM bypass events)",
            expected_value="100% Hardware PKI MFA",
            cve_ids=[],
            status="ACTIVE",
            detected_at=_iso(ref_now, hours_delta=-4),
        ),
        TelemetryAlert(
            id="TEL-002",
            system_id="SYS-LAND-02",
            control_id="Q5.2",
            source="TENABLE",
            severity="CRITICAL",
            finding_title="Tenable Critical Patching SLA Breach (9 Active CVEs)",
            telemetry_detail="Authenticated Tenable.sc scan #TS-9941 detected 9 Critical CVEs (incl. CVE-2026-21402 OpenSSL RCE and CVE-2026-19880 Windows Kernel EoP) aged 38 days against the 14-day JSP 604 SLA.",
            observed_value="9 Critical CVEs · Max age 38d",
            expected_value="0 Critical CVEs > 14d",
            cve_ids=["CVE-2026-21402", "CVE-2026-19880", "CVE-2026-20511"],
            status="ACTIVE",
            detected_at=_iso(ref_now, hours_delta=-2),
        ),
        TelemetryAlert(
            id="TEL-003",
            system_id="SYS-SPACE-01",
            control_id="Q3.4",
            source="CYSOC_SIEM",
            severity="HIGH",
            finding_title="Service Break-Glass Token Used Without Smartcard",
            telemetry_detail="CySOC telemetry detected 2 administrative API sessions bypassing hardware PKI assertion on the Skynet ground-link scheduler.",
            observed_value="2 non-PKI admin assertions",
            expected_value="0 non-PKI admin assertions",
            cve_ids=[],
            status="ACTIVE",
            detected_at=_iso(ref_now, hours_delta=-8),
        ),
        TelemetryAlert(
            id="TEL-004",
            system_id="SYS-AIR-01",
            control_id="Q5.2",
            source="TENABLE",
            severity="HIGH",
            finding_title="3 Critical CVEs Pending Offline Patch Media",
            telemetry_detail="Offline Tenable import shows 3 Critical CVEs aged 19 days awaiting airgapped media transfer and clean-room scan.",
            observed_value="3 Critical CVEs · Max age 19d",
            expected_value="0 Critical CVEs > 14d",
            cve_ids=["CVE-2026-18442", "CVE-2026-19001"],
            status="ACTIVE",
            detected_at=_iso(ref_now, hours_delta=-6),
        ),
    ]

    # Statements of Assurance (SoA)
    soas: list[StatementOfAssurance] = [
        StatementOfAssurance(
            id="SOA-LAND-02",
            system_id="SYS-LAND-02",
            status="EXPIRING_SOON",
            valid_from=_iso(ref_now, days_delta=-351),
            valid_until=_iso(ref_now, days_delta=14),
            sro_user_id="usr-sro-land",
            sro_name="Brig H. Sterling",
            rationale="Prior annual SoA nearing expiry; renewal blocked pending closure of 9 Critical CVEs, PKI MFA bypass, and expired ITHC.",
            signed_at=_iso(ref_now, days_delta=-351),
        ),
        StatementOfAssurance(
            id="SOA-AEGIS-01",
            system_id="SYS-AEGIS-01",
            status="PENDING_REVIEW",
            valid_from=_iso(ref_now, days_delta=-340),
            valid_until=_iso(ref_now, days_delta=25),
            sro_user_id="usr-sro-land",
            sro_name="Brig H. Sterling",
            rationale="1LA verification near complete; awaiting SRO countersignature on annual renewal.",
            signed_at=_iso(ref_now, days_delta=-340),
        ),
        StatementOfAssurance(
            id="SOA-LAND-01",
            system_id="SYS-LAND-01",
            status="VALID",
            valid_from=_iso(ref_now, days_delta=-100),
            valid_until=_iso(ref_now, days_delta=265),
            sro_user_id="usr-sro-land",
            sro_name="Brig H. Sterling",
            rationale="Full Secure by Design verification across tactical edge and CAPS diode controls.",
            signed_at=_iso(ref_now, days_delta=-100),
        ),
        StatementOfAssurance(
            id="SOA-AIR-01",
            system_id="SYS-AIR-01",
            status="RISK_ACCEPTED",
            valid_from=_iso(ref_now, days_delta=-140),
            valid_until=_iso(ref_now, days_delta=40),
            sro_user_id="usr-sro-maritime",
            sro_name="Cdre E. Holloway RN",
            rationale="Conditional SoA issued pending closure of offline patch media remediation tasks.",
            signed_at=_iso(ref_now, days_delta=-140),
        ),
        StatementOfAssurance(
            id="SOA-SEA-01",
            system_id="SYS-SEA-01",
            status="VALID",
            valid_from=_iso(ref_now, days_delta=-80),
            valid_until=_iso(ref_now, days_delta=285),
            sro_user_id="usr-sro-maritime",
            sro_name="Cdre E. Holloway RN",
            rationale="Verified under Type 26 Digital Maritime Platform inheritance baseline.",
            signed_at=_iso(ref_now, days_delta=-80),
        ),
        StatementOfAssurance(
            id="SOA-SPACE-01",
            system_id="SYS-SPACE-01",
            status="PENDING_REVIEW",
            valid_from=_iso(ref_now, days_delta=-345),
            valid_until=_iso(ref_now, days_delta=20),
            sro_user_id="usr-sro-maritime",
            sro_name="Cdre E. Holloway RN",
            rationale="Awaiting 1LA/2LA audit of Revision v2 snapshot and RBC sign-off on Q6.4 key fill SOP.",
            signed_at=_iso(ref_now, days_delta=-345),
        ),
        StatementOfAssurance(
            id="SOA-CYBER-01",
            system_id="SYS-CYBER-01",
            status="VALID",
            valid_from=_iso(ref_now, days_delta=-45),
            valid_until=_iso(ref_now, days_delta=320),
            sro_user_id="usr-sro-land",
            sro_name="Brig H. Sterling",
            rationale="Continuous cATO verified with 0 critical CVEs and 100% policy gate compliance.",
            signed_at=_iso(ref_now, days_delta=-45),
        ),
    ]

    # PoA&M / Risk Balance Cases
    poam_cases: list[PoamCase] = [
        PoamCase(
            id="RBC-2026-041",
            system_id="SYS-LAND-02",
            control_id="Q5.2",
            case_type="RBC",
            title="Emergency Remediation of 9 Critical Tenable CVEs on Bowman OS",
            rationale="Field deployment window delayed WSUS sync; interim firewall ACL restricts external portal ingress to bastion IPs pending emergency patch window.",
            compensating_controls="Ingress restricted to MOD bastion CIDRs + enhanced CySOC EDR containment rule active.",
            severity="CRITICAL",
            owner_name="Maj R. Brooks",
            due_at=_iso(ref_now, days_delta=10),
            status="OPEN",
            waives_telemetry_id="TEL-002",
            created_at=_iso(ref_now, days_delta=-2),
        ),
        PoamCase(
            id="RBC-2026-042",
            system_id="SYS-SPACE-01",
            control_id="Q6.4",
            case_type="RBC",
            title="Formalise Dual-Person Key Fill Custody Ledger (Skynet GS)",
            rationale="Interim physical custody log active; awaits DAA countersignature on revised Skynet crypto SOP.",
            compensating_controls="Watch Officer dual-witness paper log audited weekly by Station Security Officer.",
            severity="HIGH",
            owner_name="Sqn Ldr K. Reid RAF",
            due_at=_iso(ref_now, days_delta=14),
            status="IN_PROGRESS",
            created_at=_iso(ref_now, days_delta=-3),
        ),
        PoamCase(
            id="POAM-2026-043",
            system_id="SYS-AIR-01",
            control_id="Q5.2",
            case_type="POAM",
            title="Burn & Deploy Airgapped Patch Media for 3 Typhoon CVEs",
            rationale="Airgapped enclave requires dual-scanned optical transfer media to deploy OS security updates.",
            compensating_controls="Enclave physically isolated with CAPS diode ingress locked to signed mission payloads.",
            severity="HIGH",
            owner_name="Sqn Ldr K. Reid RAF",
            due_at=_iso(ref_now, days_delta=9),
            status="IN_PROGRESS",
            waives_telemetry_id="TEL-004",
            created_at=_iso(ref_now, days_delta=-4),
        ),
    ]

    # Pre-seeded Immutable Submission Snapshots & Assessor AI Pre-Audits
    snap_land02 = SubmissionSnapshot(
        id="SNAP-LAND02-V2",
        system_id="SYS-LAND-02",
        revision_no=2,
        lifecycle_stage="ASSESSOR_REVIEW",
        snapshot_hash=_sha("SNAP-LAND02-V2:bowman-os"),
        self_attested_pct=88,
        verified_effective_pct=52,
        profile_snapshot=systems[0].profile.model_dump(),
        responses_summary={"applicable": 95, "inherited": 14, "completed": 91, "discrepancies": 2},
        document_manifest=[
            {"id": "DOC-LAND02-HLD", "doc_type": "HLD", "title": "Bowman OS Field Portal HLD", "freshness_status": "ARCH_DRIFT_STALE"},
            {"id": "DOC-LAND02-ITHC", "doc_type": "ITHC", "title": "Bowman OS CHECK ITHC 2025", "freshness_status": "EXPIRED"},
            {"id": "DOC-LAND02-DR", "doc_type": "DR_PLAN", "title": "Bowman OS DR Plan", "freshness_status": "CURRENT"},
        ],
        telemetry_snapshot=[telemetry_alerts[0].model_dump(), telemetry_alerts[1].model_dump()],
        submitted_by="Maj R. Brooks",
        submitted_at=_iso(ref_now, days_delta=-1),
    )

    snap_space01 = SubmissionSnapshot(
        id="SNAP-SPACE01-V1",
        system_id="SYS-SPACE-01",
        revision_no=1,
        lifecycle_stage="SUBMITTED_SNAPSHOT",
        snapshot_hash=_sha("SNAP-SPACE01-V1:skynet-gs"),
        self_attested_pct=80,
        verified_effective_pct=61,
        profile_snapshot=systems[5].profile.model_dump(),
        responses_summary={"applicable": 92, "inherited": 0, "completed": 85, "discrepancies": 2},
        document_manifest=[
            {"id": "DOC-SPC01-HLD", "doc_type": "HLD", "title": "Skynet Ground Segment HLD", "freshness_status": "CURRENT"},
        ],
        telemetry_snapshot=[telemetry_alerts[2].model_dump()],
        submitted_by="Sqn Ldr K. Reid RAF",
        submitted_at=_iso(ref_now, hours_delta=-18),
    )

    snap_air01 = SubmissionSnapshot(
        id="SNAP-AIR01-V3",
        system_id="SYS-AIR-01",
        revision_no=3,
        lifecycle_stage="REMEDIATION_LOOP",
        snapshot_hash=_sha("SNAP-AIR01-V3:typhoon-mp"),
        self_attested_pct=78,
        verified_effective_pct=66,
        profile_snapshot=systems[3].profile.model_dump(),
        responses_summary={"applicable": 90, "inherited": 0, "completed": 82, "discrepancies": 1},
        document_manifest=[
            {"id": "DOC-AIR01-HLD", "doc_type": "HLD", "title": "Typhoon Mission Planning HLD", "freshness_status": "CURRENT"},
            {"id": "DOC-AIR01-ITHC", "doc_type": "ITHC", "title": "Typhoon Airgapped Enclave ITHC", "freshness_status": "CURRENT"},
        ],
        telemetry_snapshot=[telemetry_alerts[3].model_dump()],
        submitted_by="Sqn Ldr K. Reid RAF",
        submitted_at=_iso(ref_now, days_delta=-3),
    )

    rev_land02 = AssessorReview(
        id="REV-LAND02-V2",
        snapshot_id="SNAP-LAND02-V2",
        system_id="SYS-LAND-02",
        assessor_user_id="usr-jenkins",
        assessor_name="Wg Cdr S. Jenkins RAF",
        assessor_tier="1LA",
        overall_risk_rating="critical",
        recommended_decision="returned",
        assessor_decision="pending",
        executive_summary=(
            "Bowman OS Field Logistics Portal presents a severe Self-Attestation Blindspot: the project self-attests ~88% compliance "
            "while live CySOC & Tenable telemetry contradict Q3.4 (47 NTLM MFA bypasses) and Q5.2 (9 Critical CVEs aged 38d). "
            "Additionally, the CHECK ITHC expired 18 days ago and the HLD predates the Tactical Edge architecture expansion. "
            "Recommend returning to Delivery Lead with immediate remediation pack prior to SoA renewal."
        ),
        remediation_brief_md=(
            "## Assessor Gap & Remediation Pack — Bowman OS Field Logistics Portal (Snapshot v2)\n\n"
            "**Recommended Decision:** Return for Immediate Remediation (Blocks SoA Renewal in 14 days)\n\n"
            "### Critical Gaps Identified\n"
            "1. **[Q3.4 · CRITICAL] PKI MFA Contradiction (JSP 604 §4.3):** HLD §4.3 (p.9) retains legacy NTLM fallback, matching 47 live CySOC bypass events.\n"
            "2. **[Q5.2 · CRITICAL] 9 Critical CVEs Beyond 14-Day SLA (JSP 604 §5.1):** Tenable scan #TS-9941 reports OpenSSL & Kernel CVEs aged 38 days; self-attestation is still unconfirmed `auto-drafted`.\n"
            "3. **[Q1.9 · CRITICAL] Expired CHECK ITHC (JSP 604 §5.3):** Uploaded ITHC expired 18 days ago and omits Tactical Edge nodes.\n"
            "4. **[Q7.6 · HIGH] Architecture-Drift Stale HLD:** HLD v1.4 predates Tactical Edge tag addition and omits 14-day DDIL log buffering.\n\n"
            "### Required Actions to Re-Submit (v3)\n"
            "- Disable NTLM fallback across field controllers & attach IdP verification proof.\n"
            "- Patch 9 Critical CVEs (or obtain SRO time-bound Risk Balance Case sign-off on RBC-2026-041).\n"
            "- Upload HLD v2.0 covering Tactical Edge DDIL controls + current CHECK ITHC engagement / report."
        ),
        findings=[
            AuditFinding(
                id="FND-L02-1",
                severity="critical",
                control_id="Q3.4",
                document_id="DOC-LAND02-HLD",
                policy_reference="JSP 604 §4.3",
                title="Active PKI MFA Bypass Contradicting Self-Attestation & HLD",
                problem_statement="System Owner marked Q3.4 COMPLIANT, yet CySOC telemetry recorded 47 NTLM password-only logins in 72h and HLD §4.3 (p.9) still permits legacy fallback.",
                evidence_citation="DOC-LAND02-HLD p.9 (HLD §4.3) + CySOC Alert TEL-001",
                assurer_recommendation="Enforce strict PKI-only Conditional Access policy, revoke NTLM fallback, and submit updated HLD v2.0.",
                source_type="ai",
            ),
            AuditFinding(
                id="FND-L02-2",
                severity="critical",
                control_id="Q5.2",
                policy_reference="JSP 604 §5.1",
                title="9 Critical CVEs Exceeding 14-Day Patch SLA on Unconfirmed Claim",
                problem_statement="Q5.2 remains unconfirmed auto-drafted text claiming WSUS completion while Tenable reports 9 Critical CVEs (CVE-2026-21402, CVE-2026-19880) aged 38 days.",
                evidence_citation="Tenable Alert TEL-002 (Scan #TS-9941)",
                assurer_recommendation="Execute emergency patch cycle within 7 days or route RBC-2026-041 to SRO Brig Sterling for time-bound risk acceptance.",
                source_type="ai",
            ),
            AuditFinding(
                id="FND-L02-3",
                severity="critical",
                control_id="Q1.9",
                document_id="DOC-LAND02-ITHC",
                policy_reference="JSP 604 §5.3",
                title="Expired Annual CHECK ITHC & Missing DPIA",
                problem_statement="Uploaded CHECK ITHC expired 18 days ago and core DPIA artefact is missing from the Evidence Vault.",
                evidence_citation="DOC-LAND02-ITHC p.2 (Expired -18d)",
                assurer_recommendation="Upload updated CHECK ITHC report/booking and complete DPA 2018 DPIA.",
                source_type="diagnostic",
            ),
            AuditFinding(
                id="FND-L02-4",
                severity="high",
                control_id="Q7.6",
                document_id="DOC-LAND02-HLD",
                policy_reference="LCSA-04 / JSP 604 Tac-Log",
                title="Architecture-Drift Stale HLD Missing Tactical Edge Controls",
                problem_statement="HLD v1.4 predates the Tactical Edge expansion added 5 days ago and lacks offline PKI cache TTL and 14-day DDIL log buffer specifications.",
                evidence_citation="DOC-LAND02-HLD p.14 (ARCH_DRIFT_STALE)",
                assurer_recommendation="Publish HLD v2.0 addendum detailing Tactical Edge DDIL telemetry replay & zeroisation.",
                source_type="ai",
            ),
        ],
        tasks=[
            RemediationTask(
                id="TSK-L02-1",
                review_id="REV-LAND02-V2",
                system_id="SYS-LAND-02",
                party="PROJECT_LEAD",
                priority="IMMEDIATE",
                title="Disable Legacy NTLM Fallback & Enforce 100% MOD PKI MFA",
                action_detail="Remove NTLM fallback across Bowman OS field portal controllers, verify 0 bypass events in CySOC over 48h, and attach evidence to Q3.4.",
                control_id="Q3.4",
                document_id="DOC-LAND02-HLD",
                status="OPEN",
                due_at=_iso(ref_now, days_delta=5),
                source_type="ai",
                created_at=_iso(ref_now, hours_delta=-12),
                updated_at=_iso(ref_now, hours_delta=-12),
            ),
            RemediationTask(
                id="TSK-L02-2",
                review_id="REV-LAND02-V2",
                system_id="SYS-LAND-02",
                party="PROJECT_LEAD",
                priority="IMMEDIATE",
                title="Patch 9 Critical CVEs or Secure SRO Risk Balance Case (RBC-2026-041)",
                action_detail="Apply OpenSSL/Kernel updates across all 14 hosts and re-run authenticated Tenable scan, or submit compensating controls for SRO sign-off.",
                control_id="Q5.2",
                status="OPEN",
                due_at=_iso(ref_now, days_delta=7),
                source_type="ai",
                created_at=_iso(ref_now, hours_delta=-12),
                updated_at=_iso(ref_now, hours_delta=-12),
            ),
            RemediationTask(
                id="TSK-L02-3",
                review_id="REV-LAND02-V2",
                system_id="SYS-LAND-02",
                party="PROJECT_LEAD",
                priority="PRE_GATE",
                title="Reissue HLD v2.0 (Tactical Edge Addendum), Renew ITHC & Upload DPIA",
                action_detail="Resolve ARCH_DRIFT_STALE on HLD, replace expired 2025 ITHC, and upload missing DPIA artefact.",
                control_id="Q1.9",
                document_id="DOC-LAND02-ITHC",
                status="OPEN",
                due_at=_iso(ref_now, days_delta=12),
                source_type="diagnostic",
                created_at=_iso(ref_now, hours_delta=-12),
                updated_at=_iso(ref_now, hours_delta=-12),
            ),
            RemediationTask(
                id="TSK-L02-A1",
                review_id="REV-LAND02-V2",
                system_id="SYS-LAND-02",
                party="ASSURER",
                priority="IMMEDIATE",
                title="Verify CySOC Zero-NTLM Window & Confirm RBC Bastion ACLs",
                action_detail="Independent 1LA check of CySOC IdP telemetry + bastion firewall rules before recommending conditional SoA renewal to SRO.",
                control_id="Q3.4",
                status="OPEN",
                due_at=_iso(ref_now, days_delta=8),
                source_type="ai",
                created_at=_iso(ref_now, hours_delta=-12),
                updated_at=_iso(ref_now, hours_delta=-12),
            ),
        ],
        dispatched_at=None,  # Ready for 1-click Assessor Dispatch demo!
        dispatched_by=None,
        created_at=_iso(ref_now, hours_delta=-12),
        updated_at=_iso(ref_now, hours_delta=-12),
    )

    rev_air01 = AssessorReview(
        id="REV-AIR01-V3",
        snapshot_id="SNAP-AIR01-V3",
        system_id="SYS-AIR-01",
        assessor_user_id="usr-jenkins",
        assessor_name="Wg Cdr S. Jenkins RAF",
        assessor_tier="1LA",
        overall_risk_rating="high",
        recommended_decision="returned",
        assessor_decision="returned",
        executive_summary="Typhoon Mission Planning OS Node hardware diode controls are verified strong, but 3 Critical workstation CVEs require offline patch transfer closure and missing DPIA/DR artefacts must be uploaded.",
        remediation_brief_md="## Dispatched Remediation Brief — Typhoon Mission Planning OS Node (v3)\n- Close 3 offline CVEs (Q5.2) via verified optical patch transfer.\n- Upload DPIA and DR Playbook to complete baseline artefact checklist.",
        findings=[
            AuditFinding(
                id="FND-A01-1",
                severity="high",
                control_id="Q5.2",
                document_id="DOC-AIR01-ITHC",
                policy_reference="JSP 604 §5.1",
                title="3 Critical Airgapped Workstation CVEs Aged 19 Days",
                problem_statement="Offline Tenable import confirms 3 Critical CVEs awaiting media transfer.",
                evidence_citation="DOC-AIR01-ITHC p.7 + Tenable Alert TEL-004",
                assurer_recommendation="Complete offline media patch burn and upload clean re-scan log.",
                source_type="ai",
            ),
        ],
        tasks=[
            RemediationTask(
                id="TSK-A01-1",
                review_id="REV-AIR01-V3",
                system_id="SYS-AIR-01",
                party="PROJECT_LEAD",
                priority="IMMEDIATE",
                title="Complete Offline Patch Media Burn for 3 Critical CVEs",
                action_detail="Transfer verified OS updates via clean staging station, patch enclave workstations, and upload post-patch Tenable scan to Q5.2.",
                control_id="Q5.2",
                status="IN_PROGRESS",
                due_at=_iso(ref_now, days_delta=6),
                source_type="ai",
                created_at=_iso(ref_now, days_delta=-2),
                updated_at=_iso(ref_now, days_delta=-1),
            ),
            RemediationTask(
                id="TSK-A01-2",
                review_id="REV-AIR01-V3",
                system_id="SYS-AIR-01",
                party="PROJECT_LEAD",
                priority="PRE_GATE",
                title="Upload Missing DPIA & Offline DR Recovery Playbook",
                action_detail="Attach signed DPA 2018 DPIA and offline airgapped recovery playbook to satisfy core document checklist.",
                control_id="Q9.1",
                status="OPEN",
                due_at=_iso(ref_now, days_delta=10),
                source_type="diagnostic",
                created_at=_iso(ref_now, days_delta=-2),
                updated_at=_iso(ref_now, days_delta=-2),
            ),
        ],
        dispatched_at=_iso(ref_now, days_delta=-2),
        dispatched_by="Wg Cdr S. Jenkins RAF",
        created_at=_iso(ref_now, days_delta=-3),
        updated_at=_iso(ref_now, days_delta=-2),
    )

    return {
        "users": users,
        "programmes": programmes,
        "systems": systems,
        "responses": responses,
        "documents": documents,
        "telemetry_alerts": telemetry_alerts,
        "soas": soas,
        "poam_cases": poam_cases,
        "snapshots": [snap_land02, snap_space01, snap_air01],
        "reviews": [rev_land02, rev_air01],
    }
