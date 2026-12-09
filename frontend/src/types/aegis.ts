export type BranchId = 'ARMY' | 'NAVY' | 'RAF' | 'CYBER' | 'SPACE';
export type TlbCode = 'ARMY_CMD' | 'NAVY_CMD' | 'AIR_CMD' | 'STRATCOM' | 'DES_DD';
export type RoleType = 'SYSTEM_OWNER' | 'SME' | 'ASSESSOR_1LA' | 'AUDITOR_2LA' | 'SRO' | 'ADMIN';
export type Provenance = 'empty' | 'auto-drafted' | 'confirmed';
export type ScopeState = 'APPLICABLE' | 'INHERITED_VERIFIED' | 'INHERITED_STALE' | 'AUTO_NOT_APPLICABLE';
export type ClaimStatus = 'COMPLIANT' | 'PARTIAL' | 'NON_COMPLIANT' | 'UNANSWERED';
export type AssessorVerdict = 'PENDING' | 'APPROVED' | 'DISCREPANCY_FLAGGED' | 'WAIVED_BY_RBC';
export type FreshnessStatus = 'CURRENT' | 'EXPIRING_SOON' | 'EXPIRED' | 'ARCH_DRIFT_STALE';
export type DocType = 'HLD' | 'LLD' | 'ITHC' | 'DPIA' | 'SBOM' | 'RBC' | 'DR_PLAN' | 'SAFETY_CASE' | 'POLICY' | 'SOA';
export type RagStatus = 'GREEN' | 'AMBER' | 'RED';

export interface UserPersona {
  id: string;
  display_name: string;
  email: string;
  rank_or_title: string;
  role: RoleType;
  authorised_branches: BranchId[];
  authorised_compartments: string[];
  assigned_system_ids: string[] | 'ALL';
  clearance_sphere: string;
}

export interface Programme {
  id: string;
  code: string;
  name: string;
  branch: BranchId | 'JOINT';
  sro_user_id: string;
  description: string;
  classification_tier: string;
  compartment_tags: string[];
  inheritable_control_ids: string[];
  soa_status: string;
  soa_valid_until: string;
}

export interface ProfileField {
  value: string;
  provenance: Provenance;
  updated_at: string;
  source_note: string;
}

export type CapabilityProfile = Record<string, ProfileField>;

export interface ScopingTagDef {
  id: string;
  label: string;
  description: string;
  trim_summary: string;
}

export interface AssuranceDomainDef {
  id: string;
  code: string;
  name: string;
  short_name: string;
  description: string;
  control_count: number;
}

export interface SbdPrincipleScore {
  id: number;
  code: string;
  title: string;
  summary: string;
  maturity: number;
  target_maturity: number;
  rag: RagStatus;
  controls_verified: number;
  controls_applicable: number;
  controls_inherited: number;
  discrepancy_count: number;
}

export interface ControlDef {
  id: string;
  domain_id: string;
  domain_code: string;
  sbd_principle_id: number;
  title: string;
  prompt: string;
  guidance: string;
  reference: string;
  weight: 1 | 2 | 3;
  required_if_any_tags: string[];
  excluded_if_tags: string[];
  required_doc_types: string[];
  auto_na_reason: string;
}

export interface ControlResponse {
  system_id: string;
  control_id: string;
  scope_state: ScopeState;
  scope_reason: string;
  claim_status: ClaimStatus;
  answer_text: string;
  provenance: Provenance;
  source_note: string;
  local_working_note: string;
  evidence_doc_ids: string[];
  delegated_to_user_id: string | null;
  delegation_due_at: string | null;
  delegation_note: string;
  assessor_verdict: AssessorVerdict;
  assessor_note: string;
  audited_by: string | null;
  audited_at: string | null;
  updated_by: string;
  updated_at: string;
}

export interface DocumentGapFinding {
  control_id: string;
  control_title: string;
  policy_reference: string;
  status: 'SUFFICIENT' | 'PARTIAL' | 'MISSING' | 'CONTRADICTORY';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  summary: string;
  cited_page: number | null;
  cited_section: string | null;
  recommendation: string;
}

export interface EvidenceDocument {
  id: string;
  system_id: string | null;
  programme_id: string | null;
  doc_type: DocType;
  title: string;
  version: string;
  filename: string;
  mime_type: string;
  sha256: string;
  issued_at: string;
  expires_at: string;
  freshness_status: FreshnessStatus;
  freshness_reason: string;
  days_until_expiry: number;
  parse_status: string;
  gap_score: number;
  gap_findings: DocumentGapFinding[];
  uploaded_by: string;
  uploaded_at: string;
}

export interface TelemetryAlert {
  id: string;
  system_id: string;
  control_id: string;
  source: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  finding_title: string;
  telemetry_detail: string;
  observed_value: string;
  expected_value: string;
  cve_ids: string[];
  status: 'ACTIVE' | 'WAIVED_BY_RBC' | 'RESOLVED';
  waiving_rbc_id: string | null;
  detected_at: string;
}

export interface AuditFinding {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  control_id: string | null;
  document_id: string | null;
  policy_reference: string;
  title: string;
  problem_statement: string;
  evidence_citation: string;
  assurer_recommendation: string;
  source_type: string;
}

export interface RemediationTask {
  id: string;
  review_id: string;
  system_id: string;
  party: 'PROJECT_LEAD' | 'ASSURER';
  priority: 'IMMEDIATE' | 'PRE_GATE' | 'CONTINUOUS';
  title: string;
  action_detail: string;
  control_id: string | null;
  document_id: string | null;
  status: 'OPEN' | 'IN_PROGRESS' | 'ADDRESSED' | 'VERIFIED' | 'ENFORCED';
  due_at: string | null;
  source_type: string;
  created_at: string;
  updated_at: string;
}

export interface SubmissionSnapshot {
  id: string;
  system_id: string;
  revision_no: number;
  lifecycle_stage: string;
  snapshot_hash: string;
  self_attested_pct: number;
  verified_effective_pct: number;
  responses_summary: Record<string, number>;
  document_manifest: Array<Record<string, unknown>>;
  submitted_by: string;
  submitted_at: string;
}

export interface AssessorReview {
  id: string;
  snapshot_id: string;
  system_id: string;
  assessor_user_id: string | null;
  assessor_name: string;
  assessor_tier: '1LA' | '2LA';
  overall_risk_rating: 'critical' | 'high' | 'medium' | 'low';
  recommended_decision: string;
  assessor_decision: 'pending' | 'approved' | 'approved-with-conditions' | 'returned' | 'escalated';
  executive_summary: string;
  remediation_brief_md: string;
  findings: AuditFinding[];
  tasks: RemediationTask[];
  dispatched_at: string | null;
  dispatched_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface StatementOfAssurance {
  id: string;
  system_id: string;
  status: string;
  valid_from: string;
  valid_until: string;
  sro_user_id: string;
  sro_name: string;
  rationale: string;
  signed_at: string;
}

export interface PoamCase {
  id: string;
  system_id: string;
  control_id: string;
  case_type: 'POAM' | 'RBC';
  title: string;
  rationale: string;
  compensating_controls: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  owner_name: string;
  due_at: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'APPROVED_TIMEBOUND' | 'MITIGATED' | 'EXPIRED';
  waives_telemetry_id: string | null;
  sro_signed_by: string | null;
  sro_signed_at: string | null;
  created_at: string;
}

export interface AuditTrailEntry {
  seq_no: number;
  id: string;
  timestamp_utc: string;
  actor_id: string;
  actor_name: string;
  actor_role: string;
  system_id: string | null;
  system_name: string | null;
  action_type: string;
  rationale: string;
  payload_digest: string;
  prev_hash: string;
  entry_hash: string;
  kms_signature: string;
}

export interface SystemRecord {
  id: string;
  code: string;
  programme_id: string | null;
  name: string;
  branch: BranchId;
  tlb_code: TlbCode;
  tlb_name: string;
  is_joint: boolean;
  lifecycle_stage: string;
  sro_user_id: string;
  delivery_lead_user_id: string;
  classification_tier: string;
  compartment_tags: string[];
  scoping_tags: string[];
  active_critical_cves: number;
  description: string;
  profile: CapabilityProfile;
  last_architecture_change_at: string;
  last_telemetry_sync_at: string;
  created_at: string;
  updated_at: string;
}

export interface SystemMetrics {
  system_id: string;
  applicable_count: number;
  inherited_verified_count: number;
  inherited_stale_count: number;
  auto_na_count: number;
  completed_count: number;
  confirmed_count: number;
  auto_drafted_count: number;
  delegated_count: number;
  self_attested_pct: number;
  verified_effective_pct: number;
  trust_gap_pct: number;
  overall_sbd_maturity: number;
  sbd_rag: RagStatus;
  unresolved_discrepancies: number;
  waived_discrepancies: number;
  active_critical_cves: number;
  open_poams: number;
  open_remediation_tasks: number;
  stale_docs_count: number;
  expiring_docs_count: number;
  missing_doc_types: string[];
  is_blindspot: boolean;
  composite_risk_score: number;
  soa_status: string;
  soa_valid_until: string | null;
  sbd_principles: SbdPrincipleScore[];
}

export interface SystemWithMetrics {
  system: SystemRecord;
  programme_name: string | null;
  sro_name: string;
  delivery_lead_name: string;
  metrics: SystemMetrics;
}

export interface HeatmapCell {
  branch: BranchId;
  domain_id: string;
  domain_code: string;
  self_attested_pct: number | null;
  verified_pct: number | null;
  discrepancies: number;
  system_count: number;
  systems: Array<{
    system_id: string;
    system_name: string;
    score_pct: number;
    verified_pct: number;
    discrepancies: number;
  }>;
}

export interface TimelineItem {
  id: string;
  item_type: 'SOA' | 'RBC' | 'DOCUMENT';
  system_id: string;
  system_name: string;
  branch: BranchId;
  title: string;
  due_at: string;
  days_remaining: number;
  status: 'EXPIRED' | 'ARCH_DRIFT_STALE' | 'CRITICAL_30D' | 'UPCOMING_60D' | 'HEALTHY';
}

export interface VelocityPoint {
  month: string;
  verified_pct: number;
  self_attested_pct: number;
  mean_days_to_assure: number;
  open_blindspots: number;
}

export interface TlbCatalogItem {
  tlb_code: TlbCode;
  tlb_name: string;
  short_label: string;
  color: string;
}

export interface TlbSbdSummary {
  tlb_code: TlbCode;
  tlb_name: string;
  short_label: string;
  color: string;
  system_count: number;
  assured_count: number;
  blindspot_count: number;
  mean_verified_pct: number;
  mean_sbd_maturity: number;
  unresolved_discrepancies: number;
  sbd_principles: SbdPrincipleScore[];
  system_ids: string[];
}

export interface PortfolioDashboardPayload {
  persona: UserPersona;
  total_systems: number;
  assured_systems: number;
  mean_self_attested_pct: number;
  mean_verified_effective_pct: number;
  mean_sbd_maturity: number;
  total_unresolved_discrepancies: number;
  total_waived_discrepancies: number;
  blindspot_count: number;
  total_critical_cves: number;
  open_poams: number;
  stale_or_expiring_items: number;
  branch_readiness: Array<{
    branch: BranchId;
    locked: boolean;
    system_count: number;
    assured_count: number;
    verified_pct: number | null;
    self_attested_pct: number | null;
    discrepancies: number;
  }>;
  overall_sbd_principles: SbdPrincipleScore[];
  tlb_sbd_summary: TlbSbdSummary[];
  heatmap: HeatmapCell[];
  systems: SystemWithMetrics[];
  telemetry_alerts: TelemetryAlert[];
  poam_cases: PoamCase[];
  expiry_timeline: TimelineItem[];
  velocity_trend: VelocityPoint[];
  audit_trail: AuditTrailEntry[];
}

export interface BootstrapPayload {
  active_persona: UserPersona;
  users: UserPersona[];
  programmes: Programme[];
  scoping_tags: ScopingTagDef[];
  assurance_domains: AssuranceDomainDef[];
  sbd_principles: Array<{ id: number; code: string; title: string; summary: string; target_maturity: number }>;
  tlb_catalog: TlbCatalogItem[];
  policy_excerpts: Array<{ id: string; code: string; title: string; branch_scope: string; clause_code: string; text: string }>;
  my_delegations: Array<{
    system_id: string;
    system_name: string;
    control_id: string;
    control_title: string;
    due_at: string | null;
    note: string;
    claim_status: ClaimStatus;
  }>;
  my_remediation_tasks: RemediationTask[];
}

export interface SystemDetailPayload {
  system: SystemRecord;
  programme: Programme | null;
  sro_name: string;
  delivery_lead_name: string;
  metrics: SystemMetrics;
  controls: ControlDef[];
  responses: Record<string, ControlResponse>;
  documents: EvidenceDocument[];
  telemetry_alerts: TelemetryAlert[];
  poam_cases: PoamCase[];
  snapshots: SubmissionSnapshot[];
  reviews: AssessorReview[];
  remediation_tasks: RemediationTask[];
  soa: StatementOfAssurance | null;
}

export interface AssessorQueueItem {
  review: AssessorReview;
  snapshot: SubmissionSnapshot | null;
  system: SystemRecord;
  metrics: SystemMetrics;
  telemetry_alerts: TelemetryAlert[];
  documents: EvidenceDocument[];
}

export interface DeliveryChatResponse {
  agent: string;
  engine: string;
  model: string;
  tools_used: string[];
  grounding_state: string;
  assistant_message: string;
  citations: string[];
  profile_patches: Array<{
    field_key: string;
    value: string;
    provenance: Provenance;
    source_note: string;
  }>;
  control_patches: Array<{
    control_id: string;
    claim_status: ClaimStatus;
    answer_text: string;
    provenance: Provenance;
    source_note: string;
  }>;
  suggested_triage_tags: string[];
  follow_up_questions: string[];
}

export interface SroChatResponse {
  agent: string;
  engine: string;
  model: string;
  read_only_enforced: boolean;
  tools_used: string[];
  grounding_state: string;
  assistant_message: string;
  citations: string[];
  suggested_prompts: string[];
}
