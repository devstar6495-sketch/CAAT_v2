-- =============================================================================
-- Aegis CAAT — Production PostgreSQL 16 + pgvector + ABAC Row-Level Security
-- Target: Cloud SQL for PostgreSQL 16 in GCP europe-west2 (London)
-- Classification: OFFICIAL / OFFICIAL-SENSITIVE (ABAC Compartmented)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- -----------------------------------------------------------------------------
-- 1. Identity & ABAC Role Registry (hydrated via Defence Gateway OIDC claims)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id                      TEXT PRIMARY KEY,
    display_name            TEXT NOT NULL,
    email                   TEXT NOT NULL UNIQUE,
    rank_or_title           TEXT NOT NULL,
    role                    TEXT NOT NULL CHECK (
                                role IN ('SYSTEM_OWNER','SME','ASSESSOR_1LA','AUDITOR_2LA','SRO','ADMIN')
                            ),
    authorised_branches     TEXT[] NOT NULL DEFAULT ARRAY['ARMY','NAVY','RAF','CYBER','SPACE'],
    authorised_compartments TEXT[] NOT NULL DEFAULT ARRAY['UK-OFFICIAL'],
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. Programmes / Hosting Platforms (Multi-System Control & Evidence Inheritance)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS programmes (
    id                      TEXT PRIMARY KEY,
    code                    TEXT NOT NULL UNIQUE,
    name                    TEXT NOT NULL,
    branch                  TEXT NOT NULL CHECK (branch IN ('ARMY','NAVY','RAF','CYBER','SPACE','JOINT')),
    sro_user_id             TEXT NOT NULL REFERENCES users(id),
    description             TEXT NOT NULL DEFAULT '',
    classification_tier     TEXT NOT NULL DEFAULT 'OFFICIAL-SENSITIVE'
                                CHECK (classification_tier IN ('OFFICIAL','OFFICIAL-SENSITIVE')),
    compartment_tags        TEXT[] NOT NULL DEFAULT ARRAY['UK-OFFICIAL'],
    inheritable_control_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    soa_status              TEXT NOT NULL DEFAULT 'VALID'
                                CHECK (soa_status IN ('VALID','EXPIRING_SOON','EXPIRED','REVOKED')),
    soa_valid_until         TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 3. Registered Systems (Unified 3-Layer Assurance Aggregate)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS systems (
    id                          TEXT PRIMARY KEY,
    code                        TEXT NOT NULL UNIQUE,
    programme_id                TEXT REFERENCES programmes(id) ON DELETE SET NULL,
    name                        TEXT NOT NULL,
    branch                      TEXT NOT NULL CHECK (branch IN ('ARMY','NAVY','RAF','CYBER','SPACE')),
    tlb_code                    TEXT NOT NULL DEFAULT 'STRATCOM' CHECK (
                                    tlb_code IN ('ARMY_CMD','NAVY_CMD','AIR_CMD','STRATCOM','DES_DD')
                                ),
    tlb_name                    TEXT NOT NULL DEFAULT 'UK Strategic Command',
    is_joint                    BOOLEAN NOT NULL DEFAULT FALSE,
    lifecycle_stage             TEXT NOT NULL DEFAULT 'INITIATION' CHECK (
                                    lifecycle_stage IN (
                                        'INITIATION','DRAFTING','SUBMITTED_SNAPSHOT',
                                        'AI_PRE_AUDIT','ASSESSOR_REVIEW','REMEDIATION_LOOP',
                                        'AWAITING_SRO_SIGNOFF','ASSURED_LIVE','ESCALATED','RENEWAL_REQUIRED'
                                    )
                                ),
    sro_user_id                 TEXT NOT NULL REFERENCES users(id),
    delivery_lead_user_id       TEXT NOT NULL REFERENCES users(id),
    classification_tier         TEXT NOT NULL DEFAULT 'OFFICIAL-SENSITIVE'
                                    CHECK (classification_tier IN ('OFFICIAL','OFFICIAL-SENSITIVE')),
    compartment_tags            TEXT[] NOT NULL DEFAULT ARRAY['UK-OFFICIAL'],
    scoping_tags                TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    profile_json                JSONB NOT NULL DEFAULT '{}'::JSONB,
    self_attested_pct           INTEGER NOT NULL DEFAULT 0 CHECK (self_attested_pct BETWEEN 0 AND 100),
    verified_effective_pct      INTEGER NOT NULL DEFAULT 0 CHECK (verified_effective_pct BETWEEN 0 AND 100),
    overall_sbd_maturity        NUMERIC(3,2) NOT NULL DEFAULT 0.00 CHECK (overall_sbd_maturity BETWEEN 0 AND 5),
    active_critical_cves        INTEGER NOT NULL DEFAULT 0,
    is_blindspot                BOOLEAN NOT NULL DEFAULT FALSE,
    last_architecture_change_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_systems_branch ON systems(branch);
CREATE INDEX IF NOT EXISTS idx_systems_sro ON systems(sro_user_id);
CREATE INDEX IF NOT EXISTS idx_systems_programme ON systems(programme_id);

-- -----------------------------------------------------------------------------
-- 4. Master Policy & Control Catalog (7 JSP 440 SbD Principles + 108 Controls)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sbd_principles (
    id              INTEGER PRIMARY KEY CHECK (id BETWEEN 1 AND 7),
    code            TEXT NOT NULL UNIQUE,
    title           TEXT NOT NULL,
    summary         TEXT NOT NULL,
    target_maturity NUMERIC(2,1) NOT NULL DEFAULT 4.0
);

CREATE TABLE IF NOT EXISTS controls (
    id                      TEXT PRIMARY KEY,
    domain_code             TEXT NOT NULL,
    domain_name             TEXT NOT NULL,
    sbd_principle_id        INTEGER NOT NULL REFERENCES sbd_principles(id),
    title                   TEXT NOT NULL,
    prompt                  TEXT NOT NULL,
    guidance                TEXT NOT NULL,
    policy_reference        TEXT NOT NULL,
    weight                  SMALLINT NOT NULL CHECK (weight IN (1,2,3)),
    required_if_any_tags    TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    excluded_if_tags        TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    required_doc_types      TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    auto_na_reason          TEXT NOT NULL DEFAULT ''
);

-- -----------------------------------------------------------------------------
-- 5. Per-System Live Control Responses (with Provenance & SME Delegation)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS control_responses (
    system_id               TEXT NOT NULL REFERENCES systems(id) ON DELETE CASCADE,
    control_id              TEXT NOT NULL REFERENCES controls(id) ON DELETE CASCADE,
    scope_state             TEXT NOT NULL DEFAULT 'APPLICABLE' CHECK (
                                scope_state IN ('APPLICABLE','INHERITED_VERIFIED','INHERITED_STALE','AUTO_NOT_APPLICABLE')
                            ),
    claim_status            TEXT NOT NULL DEFAULT 'UNANSWERED' CHECK (
                                claim_status IN ('COMPLIANT','PARTIAL','NON_COMPLIANT','UNANSWERED')
                            ),
    answer_text             TEXT NOT NULL DEFAULT '',
    provenance              TEXT NOT NULL DEFAULT 'empty' CHECK (
                                provenance IN ('empty','auto-drafted','confirmed')
                            ),
    source_note             TEXT NOT NULL DEFAULT '',
    local_working_note      TEXT NOT NULL DEFAULT '', -- Strictly stripped by OSCAL exporter
    delegated_to_user_id    TEXT REFERENCES users(id),
    delegation_due_at       TIMESTAMPTZ,
    delegation_note         TEXT NOT NULL DEFAULT '',
    assessor_verdict        TEXT NOT NULL DEFAULT 'PENDING' CHECK (
                                assessor_verdict IN ('PENDING','APPROVED','DISCREPANCY_FLAGGED','WAIVED_BY_RBC')
                            ),
    assessor_note           TEXT NOT NULL DEFAULT '',
    updated_by              TEXT REFERENCES users(id),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (system_id, control_id)
);

-- -----------------------------------------------------------------------------
-- 6. Evidence Document Vault + pgvector Chunks (Clause-Level Grounding)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS evidence_documents (
    id                      TEXT PRIMARY KEY,
    system_id               TEXT REFERENCES systems(id) ON DELETE CASCADE,
    programme_id            TEXT REFERENCES programmes(id) ON DELETE CASCADE,
    doc_type                TEXT NOT NULL CHECK (
                                doc_type IN ('HLD','LLD','ITHC','DPIA','SBOM','RBC','DR_PLAN','SAFETY_CASE','POLICY','SOA')
                            ),
    title                   TEXT NOT NULL,
    version                 TEXT NOT NULL DEFAULT '1.0',
    filename                TEXT NOT NULL,
    mime_type               TEXT NOT NULL,
    gcs_uri                 TEXT NOT NULL,
    sha256                  TEXT NOT NULL,
    issued_at               TIMESTAMPTZ NOT NULL,
    expires_at              TIMESTAMPTZ NOT NULL,
    freshness_status        TEXT NOT NULL DEFAULT 'CURRENT' CHECK (
                                freshness_status IN ('CURRENT','EXPIRING_SOON','EXPIRED','ARCH_DRIFT_STALE')
                            ),
    freshness_reason        TEXT NOT NULL DEFAULT '',
    parse_status            TEXT NOT NULL DEFAULT 'INDEXED',
    gap_score               INTEGER NOT NULL DEFAULT 0 CHECK (gap_score BETWEEN 0 AND 100),
    gap_findings_json       JSONB NOT NULL DEFAULT '[]'::JSONB,
    compartment_tags        TEXT[] NOT NULL DEFAULT ARRAY['UK-OFFICIAL'],
    uploaded_by             TEXT REFERENCES users(id),
    uploaded_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS document_chunks (
    id                      TEXT PRIMARY KEY,
    document_id             TEXT NOT NULL REFERENCES evidence_documents(id) ON DELETE CASCADE,
    system_id               TEXT REFERENCES systems(id) ON DELETE CASCADE,
    chunk_index             INTEGER NOT NULL,
    page_number             INTEGER NOT NULL DEFAULT 1,
    section_heading         TEXT NOT NULL DEFAULT '',
    clause_code             TEXT NOT NULL DEFAULT '',
    content                 TEXT NOT NULL,
    embedding               vector(768),
    compartment_tags        TEXT[] NOT NULL DEFAULT ARRAY['UK-OFFICIAL']
);

CREATE INDEX IF NOT EXISTS idx_doc_chunks_embedding
    ON document_chunks USING hnsw (embedding vector_cosine_ops);

-- -----------------------------------------------------------------------------
-- 7. Live Telemetry Alerts (CySOC / Tenable / CI-CD cATO)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS telemetry_alerts (
    id                      TEXT PRIMARY KEY,
    system_id               TEXT NOT NULL REFERENCES systems(id) ON DELETE CASCADE,
    control_id              TEXT NOT NULL REFERENCES controls(id),
    source                  TEXT NOT NULL CHECK (source IN ('CYSOC_SIEM','TENABLE','CICD_CATO','SBOM_SCAN')),
    severity                TEXT NOT NULL CHECK (severity IN ('CRITICAL','HIGH','MEDIUM','LOW')),
    finding_title           TEXT NOT NULL,
    telemetry_detail        TEXT NOT NULL,
    observed_value          TEXT NOT NULL,
    expected_value          TEXT NOT NULL,
    cve_ids                 TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    status                  TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (
                                status IN ('ACTIVE','WAIVED_BY_RBC','RESOLVED')
                            ),
    waiving_rbc_id          TEXT,
    first_seen_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 8. Immutable Submission Snapshots, Assessor Reviews & Dual-Party Tasks
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS submission_snapshots (
    id                      TEXT PRIMARY KEY,
    system_id               TEXT NOT NULL REFERENCES systems(id) ON DELETE CASCADE,
    revision_no             INTEGER NOT NULL,
    lifecycle_stage         TEXT NOT NULL,
    snapshot_hash           TEXT NOT NULL,
    profile_snapshot        JSONB NOT NULL,
    responses_snapshot      JSONB NOT NULL,
    document_manifest       JSONB NOT NULL,
    telemetry_snapshot      JSONB NOT NULL,
    submitted_by            TEXT NOT NULL REFERENCES users(id),
    submitted_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (system_id, revision_no)
);

CREATE TABLE IF NOT EXISTS assessor_reviews (
    id                      TEXT PRIMARY KEY,
    snapshot_id             TEXT NOT NULL UNIQUE REFERENCES submission_snapshots(id) ON DELETE CASCADE,
    system_id               TEXT NOT NULL REFERENCES systems(id) ON DELETE CASCADE,
    assessor_user_id        TEXT REFERENCES users(id),
    assessor_tier           TEXT NOT NULL DEFAULT '1LA' CHECK (assessor_tier IN ('1LA','2LA')),
    overall_risk_rating     TEXT NOT NULL DEFAULT 'high' CHECK (overall_risk_rating IN ('critical','high','medium','low')),
    recommended_decision    TEXT NOT NULL DEFAULT 'pending',
    assessor_decision       TEXT NOT NULL DEFAULT 'pending' CHECK (
                                assessor_decision IN ('pending','approved','approved-with-conditions','returned','escalated')
                            ),
    executive_summary       TEXT NOT NULL DEFAULT '',
    remediation_brief_md    TEXT NOT NULL DEFAULT '',
    findings_json           JSONB NOT NULL DEFAULT '[]'::JSONB,
    dispatched_at           TIMESTAMPTZ,
    dispatched_by           TEXT REFERENCES users(id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS remediation_tasks (
    id                      TEXT PRIMARY KEY,
    review_id               TEXT NOT NULL REFERENCES assessor_reviews(id) ON DELETE CASCADE,
    system_id               TEXT NOT NULL REFERENCES systems(id) ON DELETE CASCADE,
    party                   TEXT NOT NULL CHECK (party IN ('PROJECT_LEAD','ASSURER')),
    priority                TEXT NOT NULL CHECK (priority IN ('IMMEDIATE','PRE_GATE','CONTINUOUS')),
    title                   TEXT NOT NULL,
    action_detail           TEXT NOT NULL,
    control_id              TEXT REFERENCES controls(id),
    document_id             TEXT REFERENCES evidence_documents(id),
    status                  TEXT NOT NULL DEFAULT 'OPEN' CHECK (
                                status IN ('OPEN','IN_PROGRESS','ADDRESSED','VERIFIED','ENFORCED')
                            ),
    due_at                  TIMESTAMPTZ,
    source_type             TEXT NOT NULL DEFAULT 'ai' CHECK (source_type IN ('ai','diagnostic','assessor-custom')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 9. Statements of Assurance (SoA) & Formal Risk Balance Cases (RBC / POAM)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS statements_of_assurance (
    id                      TEXT PRIMARY KEY,
    system_id               TEXT NOT NULL REFERENCES systems(id) ON DELETE CASCADE,
    status                  TEXT NOT NULL CHECK (
                                status IN ('VALID','EXPIRING_SOON','RISK_ACCEPTED','ESCALATED','PENDING_REVIEW','EXPIRED')
                            ),
    valid_from              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    valid_until             TIMESTAMPTZ NOT NULL,
    sro_user_id             TEXT NOT NULL REFERENCES users(id),
    rationale               TEXT NOT NULL,
    snapshot_id             TEXT REFERENCES submission_snapshots(id),
    signed_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS poam_cases (
    id                      TEXT PRIMARY KEY,
    system_id               TEXT NOT NULL REFERENCES systems(id) ON DELETE CASCADE,
    control_id              TEXT NOT NULL REFERENCES controls(id),
    case_type               TEXT NOT NULL DEFAULT 'RBC' CHECK (case_type IN ('POAM','RBC')),
    title                   TEXT NOT NULL,
    rationale               TEXT NOT NULL,
    compensating_controls   TEXT NOT NULL DEFAULT '',
    severity                TEXT NOT NULL CHECK (severity IN ('CRITICAL','HIGH','MEDIUM','LOW')),
    owner_name              TEXT NOT NULL,
    due_at                  TIMESTAMPTZ NOT NULL,
    status                  TEXT NOT NULL DEFAULT 'OPEN' CHECK (
                                status IN ('OPEN','IN_PROGRESS','APPROVED_TIMEBOUND','MITIGATED','EXPIRED')
                            ),
    waives_telemetry_id     TEXT REFERENCES telemetry_alerts(id),
    sro_signed_by           TEXT REFERENCES users(id),
    sro_signed_at           TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 10. Append-Only Cryptographically Hash-Chained Audit Trail Ledger
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_trail_ledger (
    seq_no                  BIGSERIAL PRIMARY KEY,
    id                      TEXT NOT NULL UNIQUE,
    timestamp_utc           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actor_id                TEXT NOT NULL,
    actor_name              TEXT NOT NULL,
    actor_role              TEXT NOT NULL,
    system_id               TEXT,
    system_name             TEXT,
    action_type             TEXT NOT NULL,
    rationale               TEXT NOT NULL DEFAULT '',
    payload_digest          TEXT NOT NULL,
    prev_hash               TEXT NOT NULL,
    entry_hash              TEXT NOT NULL,
    kms_signature           TEXT NOT NULL
);

-- Enforce immutability at DB privilege layer in production:
-- REVOKE UPDATE, DELETE ON audit_trail_ledger FROM aegis_app_role;

-- -----------------------------------------------------------------------------
-- 11. ABAC Row-Level Security (RLS) Policies
-- -----------------------------------------------------------------------------
ALTER TABLE systems ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;

CREATE POLICY abac_systems_isolation ON systems
    USING (
        current_setting('app.role', TRUE) IN ('ADMIN', 'AUDITOR_2LA')
        OR (
            compartment_tags <@ string_to_array(COALESCE(current_setting('app.compartments', TRUE), 'UK-OFFICIAL'), ',')
            AND (
                branch = ANY(string_to_array(COALESCE(current_setting('app.branches', TRUE), ''), ','))
                OR sro_user_id = current_setting('app.user_id', TRUE)
                OR delivery_lead_user_id = current_setting('app.user_id', TRUE)
            )
        )
    );

CREATE POLICY abac_docs_isolation ON evidence_documents
    USING (
        current_setting('app.role', TRUE) IN ('ADMIN', 'AUDITOR_2LA')
        OR compartment_tags <@ string_to_array(COALESCE(current_setting('app.compartments', TRUE), 'UK-OFFICIAL'), ',')
    );

CREATE POLICY abac_chunks_isolation ON document_chunks
    USING (
        current_setting('app.role', TRUE) IN ('ADMIN', 'AUDITOR_2LA')
        OR compartment_tags <@ string_to_array(COALESCE(current_setting('app.compartments', TRUE), 'UK-OFFICIAL'), ',')
    );
