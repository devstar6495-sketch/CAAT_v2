"""Canonical Pydantic domain models for Aegis CAAT."""

from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

BranchId = Literal["ARMY", "NAVY", "RAF", "CYBER", "SPACE"]
TlbCode = Literal["ARMY_CMD", "NAVY_CMD", "AIR_CMD", "STRATCOM", "DES_DD"]
RoleType = Literal["SYSTEM_OWNER", "SME", "ASSESSOR_1LA", "AUDITOR_2LA", "SRO", "ADMIN"]
ClassificationTier = Literal["OFFICIAL", "OFFICIAL-SENSITIVE"]
LifecycleStage = Literal[
    "INITIATION",
    "DRAFTING",
    "SUBMITTED_SNAPSHOT",
    "AI_PRE_AUDIT",
    "ASSESSOR_REVIEW",
    "REMEDIATION_LOOP",
    "AWAITING_SRO_SIGNOFF",
    "ASSURED_LIVE",
    "ESCALATED",
    "RENEWAL_REQUIRED",
]
Provenance = Literal["empty", "auto-drafted", "confirmed"]
ScopeState = Literal[
    "APPLICABLE", "INHERITED_VERIFIED", "INHERITED_STALE", "AUTO_NOT_APPLICABLE"
]
ClaimStatus = Literal["COMPLIANT", "PARTIAL", "NON_COMPLIANT", "UNANSWERED"]
AssessorVerdict = Literal["PENDING", "APPROVED", "DISCREPANCY_FLAGGED", "WAIVED_BY_RBC"]
FreshnessStatus = Literal["CURRENT", "EXPIRING_SOON", "EXPIRED", "ARCH_DRIFT_STALE"]
DocType = Literal[
    "HLD", "LLD", "ITHC", "DPIA", "SBOM", "RBC", "DR_PLAN", "SAFETY_CASE", "POLICY", "SOA"
]
RagStatus = Literal["GREEN", "AMBER", "RED"]
RiskRating = Literal["critical", "high", "medium", "low"]


class UserPersona(BaseModel):
    id: str
    display_name: str
    email: str
    rank_or_title: str
    role: RoleType
    authorised_branches: list[BranchId]
    authorised_compartments: list[str]
    assigned_system_ids: list[str] | Literal["ALL"] = "ALL"
    clearance_sphere: str


class Programme(BaseModel):
    id: str
    code: str
    name: str
    branch: BranchId | Literal["JOINT"]
    sro_user_id: str
    description: str = ""
    classification_tier: ClassificationTier = "OFFICIAL-SENSITIVE"
    compartment_tags: list[str] = Field(default_factory=lambda: ["UK-OFFICIAL"])
    inheritable_control_ids: list[str] = Field(default_factory=list)
    soa_status: Literal["VALID", "EXPIRING_SOON", "EXPIRED", "REVOKED"] = "VALID"
    soa_valid_until: str
    created_at: str
    updated_at: str


class ProfileField(BaseModel):
    value: str = ""
    provenance: Provenance = "empty"
    updated_at: str = ""
    source_note: str = ""


class CapabilityProfile(BaseModel):
    capability_name: ProfileField = Field(default_factory=ProfileField)
    sponsoring_unit: ProfileField = Field(default_factory=ProfileField)
    operational_purpose: ProfileField = Field(default_factory=ProfileField)
    platform_environment: ProfileField = Field(default_factory=ProfileField)
    autonomy_level: ProfileField = Field(default_factory=ProfileField)
    human_oversight: ProfileField = Field(default_factory=ProfileField)
    data_classification: ProfileField = Field(default_factory=ProfileField)
    ddil_and_edge_notes: ProfileField = Field(default_factory=ProfileField)
    safety_and_hazard_controls: ProfileField = Field(default_factory=ProfileField)
    cyber_and_telemetry_controls: ProfileField = Field(default_factory=ProfileField)
    test_and_evaluation_plan: ProfileField = Field(default_factory=ProfileField)
    monitoring_and_review_cadence: ProfileField = Field(default_factory=ProfileField)


class ScopingTagDef(BaseModel):
    id: str
    label: str
    description: str
    trim_summary: str


class AssuranceDomainDef(BaseModel):
    id: str
    code: str
    name: str
    short_name: str
    description: str
    control_count: int


class SbdPrincipleDef(BaseModel):
    id: int
    code: str
    title: str
    summary: str
    target_maturity: float = 4.0


class SbdPrincipleScore(BaseModel):
    id: int
    code: str
    title: str
    summary: str
    maturity: float
    target_maturity: float
    rag: RagStatus
    controls_verified: int
    controls_applicable: int
    controls_inherited: int
    discrepancy_count: int


class ControlDef(BaseModel):
    id: str
    domain_id: str
    domain_code: str
    sbd_principle_id: int
    title: str
    prompt: str
    guidance: str
    reference: str
    weight: Literal[1, 2, 3]
    required_if_any_tags: list[str] = Field(default_factory=list)
    excluded_if_tags: list[str] = Field(default_factory=list)
    required_doc_types: list[str] = Field(default_factory=list)
    auto_na_reason: str = ""


class ControlResponse(BaseModel):
    system_id: str
    control_id: str
    scope_state: ScopeState = "APPLICABLE"
    scope_reason: str = ""
    claim_status: ClaimStatus = "UNANSWERED"
    answer_text: str = ""
    provenance: Provenance = "empty"
    source_note: str = ""
    local_working_note: str = ""
    evidence_doc_ids: list[str] = Field(default_factory=list)
    delegated_to_user_id: Optional[str] = None
    delegation_due_at: Optional[str] = None
    delegation_note: str = ""
    assessor_verdict: AssessorVerdict = "PENDING"
    assessor_note: str = ""
    audited_by: Optional[str] = None
    audited_at: Optional[str] = None
    updated_by: str = ""
    updated_at: str = ""


class DocumentChunk(BaseModel):
    id: str
    document_id: str
    chunk_index: int
    page_number: int = 1
    section_heading: str = ""
    clause_code: str = ""
    content: str


class DocumentGapFinding(BaseModel):
    control_id: str
    control_title: str
    policy_reference: str
    status: Literal["SUFFICIENT", "PARTIAL", "MISSING", "CONTRADICTORY"]
    severity: Literal["CRITICAL", "HIGH", "MEDIUM", "LOW"]
    summary: str
    cited_page: Optional[int] = None
    cited_section: Optional[str] = None
    recommendation: str


class EvidenceDocument(BaseModel):
    id: str
    system_id: Optional[str] = None
    programme_id: Optional[str] = None
    doc_type: DocType
    title: str
    version: str = "1.0"
    filename: str
    mime_type: str = "text/plain"
    sha256: str
    issued_at: str
    expires_at: str
    freshness_status: FreshnessStatus = "CURRENT"
    freshness_reason: str = ""
    days_until_expiry: int = 365
    parse_status: Literal["INDEXED", "PENDING", "ERROR"] = "INDEXED"
    gap_score: int = 0
    gap_findings: list[DocumentGapFinding] = Field(default_factory=list)
    chunks: list[DocumentChunk] = Field(default_factory=list)
    compartment_tags: list[str] = Field(default_factory=lambda: ["UK-OFFICIAL"])
    uploaded_by: str = ""
    uploaded_at: str = ""


class PolicyExcerpt(BaseModel):
    id: str
    code: str
    title: str
    branch_scope: str
    clause_code: str
    text: str


class TelemetryAlert(BaseModel):
    id: str
    system_id: str
    control_id: str
    source: str
    severity: Literal["CRITICAL", "HIGH", "MEDIUM", "LOW"]
    finding_title: str
    telemetry_detail: str
    observed_value: str
    expected_value: str
    cve_ids: list[str] = Field(default_factory=list)
    status: Literal["ACTIVE", "WAIVED_BY_RBC", "RESOLVED"] = "ACTIVE"
    waiving_rbc_id: Optional[str] = None
    detected_at: str


class AuditFinding(BaseModel):
    id: str
    severity: RiskRating
    control_id: Optional[str] = None
    document_id: Optional[str] = None
    policy_reference: str = ""
    title: str
    problem_statement: str
    evidence_citation: str = ""
    assurer_recommendation: str
    source_type: Literal["ai", "diagnostic", "assessor-custom"] = "ai"


class RemediationTask(BaseModel):
    id: str
    review_id: str
    system_id: str
    party: Literal["PROJECT_LEAD", "ASSURER"]
    priority: Literal["IMMEDIATE", "PRE_GATE", "CONTINUOUS"]
    title: str
    action_detail: str
    control_id: Optional[str] = None
    document_id: Optional[str] = None
    status: Literal["OPEN", "IN_PROGRESS", "ADDRESSED", "VERIFIED", "ENFORCED"] = "OPEN"
    due_at: Optional[str] = None
    source_type: Literal["ai", "diagnostic", "assessor-custom"] = "ai"
    created_at: str
    updated_at: str


class SubmissionSnapshot(BaseModel):
    id: str
    system_id: str
    revision_no: int
    lifecycle_stage: LifecycleStage
    snapshot_hash: str
    self_attested_pct: int
    verified_effective_pct: int
    profile_snapshot: dict[str, Any]
    responses_summary: dict[str, Any]
    document_manifest: list[dict[str, Any]]
    telemetry_snapshot: list[dict[str, Any]]
    submitted_by: str
    submitted_at: str


class AssessorReview(BaseModel):
    id: str
    snapshot_id: str
    system_id: str
    assessor_user_id: Optional[str] = None
    assessor_name: str = ""
    assessor_tier: Literal["1LA", "2LA"] = "1LA"
    overall_risk_rating: RiskRating = "high"
    recommended_decision: str = "returned"
    assessor_decision: Literal[
        "pending", "approved", "approved-with-conditions", "returned", "escalated"
    ] = "pending"
    executive_summary: str = ""
    remediation_brief_md: str = ""
    findings: list[AuditFinding] = Field(default_factory=list)
    tasks: list[RemediationTask] = Field(default_factory=list)
    dispatched_at: Optional[str] = None
    dispatched_by: Optional[str] = None
    created_at: str
    updated_at: str


class StatementOfAssurance(BaseModel):
    id: str
    system_id: str
    status: Literal[
        "VALID", "EXPIRING_SOON", "RISK_ACCEPTED", "ESCALATED", "PENDING_REVIEW", "EXPIRED"
    ]
    valid_from: str
    valid_until: str
    sro_user_id: str
    sro_name: str
    rationale: str
    snapshot_id: Optional[str] = None
    signed_at: str


class PoamCase(BaseModel):
    id: str
    system_id: str
    control_id: str
    case_type: Literal["POAM", "RBC"] = "RBC"
    title: str
    rationale: str
    compensating_controls: str = ""
    severity: Literal["CRITICAL", "HIGH", "MEDIUM", "LOW"] = "HIGH"
    owner_name: str
    due_at: str
    status: Literal["OPEN", "IN_PROGRESS", "APPROVED_TIMEBOUND", "MITIGATED", "EXPIRED"] = "OPEN"
    waives_telemetry_id: Optional[str] = None
    sro_signed_by: Optional[str] = None
    sro_signed_at: Optional[str] = None
    created_at: str


class AuditTrailEntry(BaseModel):
    seq_no: int
    id: str
    timestamp_utc: str
    actor_id: str
    actor_name: str
    actor_role: str
    system_id: Optional[str] = None
    system_name: Optional[str] = None
    action_type: str
    rationale: str
    payload_digest: str
    prev_hash: str
    entry_hash: str
    kms_signature: str


class SystemRecord(BaseModel):
    id: str
    code: str
    programme_id: Optional[str] = None
    name: str
    branch: BranchId
    tlb_code: TlbCode = "STRATCOM"
    tlb_name: str = "UK Strategic Command"
    is_joint: bool = False
    lifecycle_stage: LifecycleStage = "DRAFTING"
    sro_user_id: str
    delivery_lead_user_id: str
    classification_tier: ClassificationTier = "OFFICIAL-SENSITIVE"
    compartment_tags: list[str] = Field(default_factory=lambda: ["UK-OFFICIAL"])
    scoping_tags: list[str] = Field(default_factory=list)
    active_critical_cves: int = 0
    description: str = ""
    profile: CapabilityProfile = Field(default_factory=CapabilityProfile)
    last_architecture_change_at: str
    last_telemetry_sync_at: str
    created_at: str
    updated_at: str


class SystemMetrics(BaseModel):
    system_id: str
    applicable_count: int
    inherited_verified_count: int
    inherited_stale_count: int
    auto_na_count: int
    completed_count: int
    confirmed_count: int
    auto_drafted_count: int
    delegated_count: int
    self_attested_pct: int
    verified_effective_pct: int
    trust_gap_pct: int
    overall_sbd_maturity: float
    sbd_rag: RagStatus
    unresolved_discrepancies: int
    waived_discrepancies: int
    active_critical_cves: int
    open_poams: int
    open_remediation_tasks: int
    stale_docs_count: int
    expiring_docs_count: int
    missing_doc_types: list[str]
    is_blindspot: bool
    composite_risk_score: int
    soa_status: str
    soa_valid_until: Optional[str] = None
    sbd_principles: list[SbdPrincipleScore]


class SystemWithMetrics(BaseModel):
    system: SystemRecord
    programme_name: Optional[str] = None
    sro_name: str
    delivery_lead_name: str
    metrics: SystemMetrics


class HeatmapCellSystem(BaseModel):
    system_id: str
    system_name: str
    score_pct: int
    verified_pct: int
    discrepancies: int


class HeatmapCell(BaseModel):
    branch: BranchId
    domain_id: str
    domain_code: str
    self_attested_pct: Optional[int] = None
    verified_pct: Optional[int] = None
    discrepancies: int = 0
    system_count: int = 0
    systems: list[HeatmapCellSystem] = Field(default_factory=list)


class TimelineItem(BaseModel):
    id: str
    item_type: Literal["SOA", "RBC", "DOCUMENT"]
    system_id: str
    system_name: str
    branch: BranchId
    title: str
    due_at: str
    days_remaining: int
    status: Literal["EXPIRED", "ARCH_DRIFT_STALE", "CRITICAL_30D", "UPCOMING_60D", "HEALTHY"]


class VelocityPoint(BaseModel):
    month: str
    verified_pct: int
    self_attested_pct: int
    mean_days_to_assure: int
    open_blindspots: int


class TlbSbdSummary(BaseModel):
    tlb_code: TlbCode
    tlb_name: str
    short_label: str
    color: str
    system_count: int
    assured_count: int
    blindspot_count: int
    mean_verified_pct: int
    mean_sbd_maturity: float
    unresolved_discrepancies: int
    sbd_principles: list[SbdPrincipleScore]
    system_ids: list[str]


class PortfolioDashboardPayload(BaseModel):
    persona: UserPersona
    total_systems: int
    assured_systems: int
    mean_self_attested_pct: int
    mean_verified_effective_pct: int
    mean_sbd_maturity: float
    total_unresolved_discrepancies: int
    total_waived_discrepancies: int
    blindspot_count: int
    total_critical_cves: int
    open_poams: int
    stale_or_expiring_items: int
    branch_readiness: list[dict[str, Any]]
    overall_sbd_principles: list[SbdPrincipleScore] = Field(default_factory=list)
    tlb_sbd_summary: list[TlbSbdSummary] = Field(default_factory=list)
    heatmap: list[HeatmapCell]
    systems: list[SystemWithMetrics]
    telemetry_alerts: list[TelemetryAlert]
    poam_cases: list[PoamCase]
    expiry_timeline: list[TimelineItem]
    velocity_trend: list[VelocityPoint]
    audit_trail: list[AuditTrailEntry]


# -----------------------------------------------------------------------------
# API Request DTOs
# -----------------------------------------------------------------------------
class CreateSystemRequest(BaseModel):
    name: str
    branch: BranchId
    tlb_code: Optional[TlbCode] = None
    is_joint: bool = False
    programme_id: Optional[str] = None
    description: str = ""
    scoping_tags: list[str] = Field(default_factory=list)
    compartment_tags: list[str] = Field(default_factory=lambda: ["UK-OFFICIAL"])
    sro_user_id: Optional[str] = None
    architecture_notes: str = ""


class UpdateTriageRequest(BaseModel):
    scoping_tags: list[str]
    programme_id: Optional[str] = None


class ProfileFieldPatch(BaseModel):
    field_key: str
    value: str
    provenance: Provenance = "confirmed"
    source_note: str = ""
    explicit_override: bool = False


class PatchProfileRequest(BaseModel):
    patches: list[ProfileFieldPatch]


class PatchControlRequest(BaseModel):
    claim_status: Optional[ClaimStatus] = None
    answer_text: Optional[str] = None
    provenance: Optional[Provenance] = None
    source_note: Optional[str] = None
    local_working_note: Optional[str] = None
    evidence_doc_ids: Optional[list[str]] = None
    explicit_override: bool = False


class DelegateControlRequest(BaseModel):
    delegated_to_user_id: Optional[str] = None
    delegation_due_at: Optional[str] = None
    delegation_note: str = ""


class UploadDocumentRequest(BaseModel):
    doc_type: DocType
    title: str
    version: str = "1.0"
    filename: str
    mime_type: str = "text/plain"
    issued_at: Optional[str] = None
    expires_at: Optional[str] = None
    content_text: Optional[str] = None
    content_base64: Optional[str] = None


class AssessorControlVerdictRequest(BaseModel):
    verdict: AssessorVerdict
    assessor_note: str = ""


class AssessorReviewUpdateRequest(BaseModel):
    assessor_decision: Optional[
        Literal["pending", "approved", "approved-with-conditions", "returned", "escalated"]
    ] = None
    executive_summary: Optional[str] = None
    remediation_brief_md: Optional[str] = None
    add_task: Optional[dict[str, Any]] = None


class DispatchReviewRequest(BaseModel):
    assessor_decision: Literal[
        "approved", "approved-with-conditions", "returned", "escalated"
    ]
    remediation_brief_md: Optional[str] = None
    notify_channels: list[Literal["WORKSPACE", "EMAIL", "TEAMS"]] = Field(
        default_factory=lambda: ["WORKSPACE", "EMAIL", "TEAMS"]
    )


class UpdateTaskStatusRequest(BaseModel):
    status: Literal["OPEN", "IN_PROGRESS", "ADDRESSED", "VERIFIED", "ENFORCED"]


class SignSoaRequest(BaseModel):
    system_id: str
    status: Literal["VALID", "RISK_ACCEPTED", "ESCALATED"]
    valid_months: int = 12
    rationale: str


class CreateOrSignRbcRequest(BaseModel):
    system_id: str
    control_id: str
    case_type: Literal["POAM", "RBC"] = "RBC"
    title: str
    rationale: str
    compensating_controls: str = ""
    severity: Literal["CRITICAL", "HIGH", "MEDIUM", "LOW"] = "HIGH"
    owner_name: str
    due_days: int = 90
    waives_telemetry_id: Optional[str] = None
    approve_immediately: bool = False


class ChatRequest(BaseModel):
    message: str
    system_id: Optional[str] = None
    portfolio_filters: dict[str, Any] = Field(default_factory=dict)
    mode: Literal["chat", "precheck", "draft-section"] = "chat"
    target_doc_type: Optional[str] = None
    history: list[dict[str, str]] = Field(default_factory=list)
