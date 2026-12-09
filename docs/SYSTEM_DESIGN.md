# System Design Document: Aegis CAAT
## Next-Generation UK Defence Continuous Cyber Assurance & Risk Platform

| Document Control | Value |
|---|---|
| **Document ID** | `AEGIS-CAAT-SDD` |
| **Version** | `v1.5.0` (SemVer — tagged `sdd-v1.5.0` in Git) |
| **Status** | Approved Baseline |
| **Classification Scope** | `OFFICIAL` / `OFFICIAL-SENSITIVE` (ABAC-Compartmented, OSCAL 1.1.2 Export-Ready) |
| **Target Cloud Platform** | Google Cloud Platform (GCP) — `europe-west2` (London) |
| **ADRs & Docs Workflow** | [docs/adr/README.md](adr/README.md) · [docs/CONTRIBUTING_DOCS.md](CONTRIBUTING_DOCS.md) |

### Revision History

| Version | Date (UTC) | Author / Approver | Summary of Changes | Related ADR / Tag |
|---|---|---|---|---|
| `v1.0.0` | `2026-12-09` | Programme Architect / Approved | Initial ratified production architecture synthesizing `aegis-assurance-facilitator`, `mod-caat-cross-domain-assurance-prototype`, and `uk-defence-cyber-assurance-&-risk-hub` on GCP `europe-west2`. | `ADR-0001`..`0003` · `sdd-v1.0.0` |
| `v1.1.0` | `2026-12-09` | Programme Architect / User Requested | Replaced dark-first slate theme with the official **GOV.UK Design System** visual language (`#0b0c0c` Crown header, `#1d70b8` GOV.UK Blue rule & links, `#ffffff`/`#f3f2f1` surfaces, `#00703c` green primary CTAs, `#ffdd00` yellow focus states, GOV.UK tags/banners, and Crown Copyright footer) while retaining all Aegis layouts and `uk-defence-cyber` dashboards. | `ADR-0004` · `sdd-v1.1.0` |
| `v1.2.0` | `2026-12-09` | Programme Architect / User Requested | Added first-class UK MOD **Top Level Budget (TLB)** taxonomy (`Army Command`, `Navy Command`, `Air Command`, `UK Strategic Command`, `DE&S / Defence Digital`), deterministic 7-axis **TLB × SbD (`SbD-P1`–`SbD-P7`)** rollup analytics, and an interactive **3-Level Drill-Down Spider Diagram** on the Executive Portfolio Dashboard (Whole Defence → TLB Command Area → Individual Project) with SRO AI Advisor TLB integration. | `ADR-0005` · `sdd-v1.2.0` |
| `v1.4.0` | `2026-12-09` | Programme Architect / User Requested | Added a GOV.UK **Guidance, Glossary & FAQ** link section at the bottom of the **Front Door** page navigating directly to searchable A–Z **Defence Cyber Assurance Glossary** (`#glossary`) and official GOV.UK Accordion **Frequently Asked Questions** (`#faq`) sections (plus Crown Copyright footer shortcuts). *(Version incremented directly to `v1.4.0` per programme request.)* | `ADR-0006` · `sdd-v1.4.0` |
| `v1.5.0` | `2026-12-09` | Programme Architect / User Requested | Enriched the **FAQ** section (`#faq`) with verified links to applicable UK MOD, GOV.UK, NCSC, ICO, and NIST assurance policies and guidance documents, live grounded MODNET policy excerpts (`JSP 440 L5C`, `JSP 604`), a Required Submission Documents & Freshness matrix, contextual policy references on FAQ answers, and a GOV.UK **5-Step "How to Fill In a Submission" Guide** (`#how-to-submit`, `#policies-and-documents`). | `ADR-0007` · `sdd-v1.5.0` |

> [!IMPORTANT]
> This blueprint synthesizes the strongest architectural, visual, data, and governance patterns from three reference prototypes — `aegis-assurance-facilitator`, `mod-caat-cross-domain-assurance-prototype`, and `uk-defence-cyber-assurance-&-risk-hub` — into a single cohesive, production-grade UK MOD enterprise system designed to compress the full Secure by Design (SbD) assurance loop from months to days.

---

## 1. Executive Summary & Problem Statement

### 1.1 Core Problem
The existing UK MOD Cyber Assurance & Accreditation Tooling (CAAT) lifecycle suffers from four compounding operational bottlenecks:

1. **High-Friction System Registration & Multi-System Overhead:** Delivery teams struggle to interpret assurance questionnaires, determine which controls apply to their architecture, and repeatedly answer identical baseline controls when registering multiple systems within the same programme or hosting platform.
2. **Incomplete & Out-of-Date Evidence Sets:** Project teams submit architecture designs, penetration tests (ITHC), Risk Balance Cases (RBCs), and SBOMs with missing policy coverage or silent staleness (expired tests, or designs predating recent architectural changes), discovered only weeks later during manual review.
3. **SRO Portfolio Blindspots:** Senior Responsible Owners (SROs) responsible for multiple capabilities lack an intuitive, real-time view distinguishing genuinely assured systems from "green watermelon" systems (high self-attestation masking live CySOC/vulnerability telemetry contradictions or expiring documentation), and cannot quickly interrogate risks or mitigation options.
4. **Slow, Disconnected Assessor Iteration Loops:** First-Line (1LA) and Second-Line (2LA — CyDR / CySAAS) assessors spend excessive time manually cross-referencing answers against sprawling PDF packs and drafting ad-hoc feedback emails that do not flow back into the project team's workspace as trackable remediation work.

### 1.2 Strategic Objectives
**Aegis CAAT** solves these problems by unifying **conversational AI-assisted authoring**, **multimodal document gap & staleness intelligence**, **real-time multi-domain executive risk visibility**, and **human-gated automated assessor reporting** onto a single sovereign GCP platform:

- **For Delivery Teams / System Owners:** Zero-blank-form registration, Programme/Platform control inheritance, architectural Smart Triage, real-time AI assistance for answering questions and pinpointing document shortfalls *before* submission.
- **For SROs:** Instant executive visibility across all owned systems (Self-Attested vs. Assessor-Verified posture, Blindspot Matrix, Discrepancy-Override Heatmap, SoA & Document Expiry Timeline) paired with an RBAC-scoped **SRO AI Portfolio Advisor Chatbot**.
- **For 1LA / 2LA Assessors:** Immutable versioned submission dossiers, automated AI pre-audit cross-examining answers × uploaded documents × policy clauses × live CySOC/Tenable telemetry, and **1-click human-gated dispatch** of structured Gap & Remediation Packs directly into Project Leads' workspaces.

### 1.3 Agreed Architectural Decisions Register

| # | Architecture Branch | Binding Decision |
|---|---|---|
| **D1** | **Target Maturity** | Production-grade UK MOD / GCP enterprise blueprint (full IAM, persistence, Vertex AI, integrations). |
| **D2** | **Security & Cross-Domain** | Single-tier `OFFICIAL` / `OFFICIAL-SENSITIVE` platform with ABAC compartment labels + strict NIST OSCAL 1.1.2 export hook for future Low-to-High CDS promotion to `SECRET`. |
| **D3** | **Assurance Framework & Multi-System Model** | Unified 3-Layer Model: Conversational Front-Door & Smart Triage → auto-scopes 108 granular controls & required documents → rolls up to 7 JSP 440 Leaflet 5C SbD Principles (`0–5` maturity) & Statement of Assurance (SoA), with Programme/Platform Control & Evidence Inheritance. |
| **D4** | **Document AI & Staleness** | Full multimodal parsing (PDF, DOCX, architecture diagrams, CycloneDX SBOMs) via Document AI + Vertex AI, clause/page-level control gap mapping, dual staleness engine (calendar expiry + architecture drift), and provenance-guarded guided drafting (`empty → auto-drafted → confirmed`). |
| **D5** | **Assessor AI Loop & Governance** | Two-Stage Loop: Self-service Delivery Co-Pilot pre-check during drafting + Human-Gated Assessor AI Dispatch (Assessor AI drafts Gap & Remediation Pack on submission; human Assessor approves with 1 click → pushes linked remediation tasks into Project Lead's workspace & dispatches Email/Teams brief). |
| **D6** | **Look & Feel & Dashboards** | **GOV.UK Design System** visual language (`v1.1.0` — `ADR-0004`: `#0b0c0c` Crown header, `#1d70b8` GOV.UK Blue border & links, `#ffffff`/`#f3f2f1` light surfaces, `#00703c` green buttons, `#ffdd00` yellow focus rings, official GOV.UK tags/banners, Crown Copyright footer) applied across Aegis's branch photography/split workspace layouts and `uk-defence-cyber`'s full executive dashboard suite + slide-over SRO AI Advisor Drawer. |
| **D7** | **External Integrations** | Core MOD Internal Only: Defence Gateway SSO (OIDC/SAML), live CySOC/Tenable/CI-CD telemetry ingestion, Email/Teams notifications, and OSCAL 1.1.2 export (no external contractor login portal; supplier SBOMs/artefacts uploaded by internal MOD teams). |
| **D8** | **GCP & AI Runtime** | Serverless GCP + Google ADK Multi-Agent Architecture: Cloud Run (Web/API + ADK Agents + async Pub/Sub workers), Cloud SQL PostgreSQL (`pgvector` + ABAC RLS), CMEK Cloud Storage Vault, Document AI, Vertex AI Gemini models in `europe-west2` with VPC-SC & zero data retention. |
| **D9** | **Lifecycle & Risk Acceptance** | Full Continuous SbD Lifecycle: CADMID/SbD stages (`Initiation → Design → Pre-Live → Assured/Live → Renewal`), immutable versioned submission snapshots, strict 1LA/2LA separation of duties, time-bound SRO SoA & formal Risk Balance Case (RBC) sign-offs, and automated drift/expiry triggers. |

---

## 2. Prototype Synthesis Matrix & Defect Remediation

### 2.1 Component Provenance Across Reference Prototypes

| Capability Area | Primary Source Prototype | Exact Elements Adopted | Enhancements for Production |
|---|---|---|---|
| **Visual Design System & Shell** | **GOV.UK Design System** + `aegis-assurance-facilitator` layouts (`v1.1.0`) | Official GOV.UK Crown header (`#0b0c0c` + `10px` `#1d70b8` rule), Phase Banner, `#f3f2f1` Service Navigation bar, `#ffffff` canvas, `#00703c` primary CTA buttons, `#ffdd00` focus states, official GOV.UK semantic tags, square `0px` geometry, and Crown Copyright footer paired with Aegis's 6-col UK Defence branch photography bento, geometric SVG insignias, and viewport-locked split workspace. | Persistent `OFFICIAL-SENSITIVE` phase/handling strip; strict WCAG 2.2 AA (`19.6:1` text contrast); print-friendly SRO executive views; responsive slide-over SRO Chatbot drawer. |
| **AI Authoring & Provenance** | `aegis-assurance-facilitator` | Zero-blank-form conversational Co-Pilot; per-field provenance (`empty` / `auto-drafted` / `confirmed`) protecting confirmed facts from silent AI overwrite; explicit plain-English override flag; honest grounding invariant (zero fabricated citations when ungrounded); dual-party mitigations (Inputer Actions vs. Assurer Governance Controls). | Migrate off AI Studio preview `'gemini-4-hydrogen'` to production Vertex AI Gemini models via Google ADK; replace naive `\n{2,}` chunking and 12-passage truncation with Document AI + `pgvector` hybrid RAG; stream responses via SSE. |
| **Assurance Data Model & Assessor Governance** | `mod-caat-cross-domain-assurance-prototype` | 7 UK MOD JSP 440 Leaflet 5C SbD Principles (`SbD-P1`–`SbD-P7`, `0–5` maturity); Statement of Assurance (SoA) lifecycle & expiry; distinct `1LA`, `2LA (CyDR/CySAAS)`, and `SRO` governance roles; live cATO feed status model; immutable cryptographically hash-chained Audit Trail; strict allow-list OSCAL export & Quarantine validator. | Upgrade to full relational PostgreSQL schema with granular controls, evidence documents, PoA&Ms, and RBCs; full NIST OSCAL 1.1.2 schema conformance (`findings`/`observations`/`back-matter` + real WebCrypto/KMS Ed25519 signing); derive SbD maturity mathematically from granular controls instead of linear slider approximation. |
| **Executive Dashboards & Control Ergonomics** | `uk-defence-cyber-assurance-&-risk-hub` | Sovereign Posture Radial Dial + 5-Domain Readiness Strip; 4-Col Precision KPI Strip; 5×10 Multi-Domain Control Heatmap with **Discrepancy-Override RAG**; 4-Quadrant **Blindspot Scatter Matrix** (collision-free labels + crosshairs) paired with System Telemetry Dossier; risk-sorted Bottleneck Register; linked PoA&M / RBC Register; 6-tag **Smart Triage** auto-scoping (`AUTO_NOT_APPLICABLE`); Smart Accordion Compression; SME Delegation. | Re-skin in Aegis dark aesthetic; add **Verified vs. Self-Attested** dual scoring, **SoA & Document Expiry Timeline**, historical velocity trends, dashboard-local search/filters, and slide-over SRO Chatbot. |

### 2.2 Prototype Bugs & Gaps Explicitly Remediated in Target Design

> [!WARNING]
> Auditing the three reference codebases surfaced 9 subtle architectural and logic bugs. Every one is explicitly prevented by design in Aegis CAAT:

1. **Silent Post-Submission Mutation (`aegis`):** Submitting a record did not freeze it. **Fix:** Submitting creates an immutable `submission_snapshots` revision; edits in the live workspace target `draft_revision + 1` until formally re-submitted.
2. **Broken Feedback Loop (`aegis`):** Assurer-created `inputerMitigations` never appeared in the Submitter's workspace. **Fix:** 1-click Assessor Dispatch materializes `remediation_tasks` and `poam_cases` linked directly to the exact `control_id` and `document_id` inside the Delivery Team's Workspace.
3. **Separation-of-Duties Violation (`uk-defence-cyber`):** `canPersonaEditResponses()` allowed `ACCREDITOR` to directly modify System Owner answers. **Fix:** Strict server-side RBAC + PostgreSQL RLS prohibits 1LA/2LA/SRO roles from editing Delivery Team attestations; assessors write strictly to `audit_findings`, `remediation_tasks`, and `audit_verdicts`.
4. **Irresolvable Telemetry Discrepancy (`uk-defence-cyber`):** Approving a control with compensating controls could not clear a CySOC alert unless the owner falsely flipped status to `NON_COMPLIANT`. **Fix:** An approved, time-bound **Risk Balance Case (RBC)** transitions the control discrepancy from `UNRESOLVED_BLINDSPOT` to `RISK_ACCEPTED_TIMEBOUND` (preserving audit visibility while lifting the red blindspot block until RBC expiry).
5. **Blindspot Threshold Mismatch (`uk-defence-cyber`):** Metrics flagged blindspots at `score >= 80 && vulns >= 5` while the scatter quadrant began at `75% / 4 CVEs`. **Fix:** Single canonical server-side rules engine (`>= 75% Self-Attested` AND `[>= 4 Critical CVEs OR >= 2 Unresolved Telemetry Discrepancies]`) driving both KPIs and scatter quadrant geometry.
6. **Inflated Portfolio Mean (`uk-defence-cyber`):** Unverified blindspot systems inflated the executive portfolio average. **Fix:** Compute and display two explicit metrics everywhere: **Self-Attested Score** and **Assessor-Verified Effective Score** (applying deterministic discrepancy/staleness penalties).
7. **Orphaned SME Delegations (`uk-defence-cyber`):** `delegatedCount` was computed but never shown, with no SME inbox. **Fix:** Dedicated `"My Delegations"` filter & header badge in the Facilitator Workspace plus Email/Teams task notifications.
8. **Blindspot Policy-Only Evidence (`aegis`):** Only policy PDFs could be uploaded, and `assurer.ts` never saw actual policy passage text. **Fix:** Full project **Evidence Document Vault** + multimodal Document AI parsing + `pgvector` retrieval passing grounded clause & document excerpts to both Delivery Co-Pilot and Assessor AI.
9. **Non-Production Runtime Quirks (`aegis` / `mod-caat`):** Hardcoded `PORT=3000`, `'gemini-4-hydrogen'` model name, un-debounced keystroke `PUT` saves, `Math.random()` audit IDs, and non-crypto hash functions. **Fix:** Cloud Run `PORT` (`8080`), Vertex AI stable Gemini endpoints, UUIDv7 primary keys, debounced optimistic updates, and Cloud KMS-backed SHA-256 / Ed25519 audit chaining.

---

## 3. Personas, Access Control (RBAC + ABAC) & User Journeys

### 3.1 Canonical Personas & Separation-of-Duties Matrix

| Capability / Action | System Owner / Delivery Lead | SME Contributor | 1LA Assessor | 2LA Auditor (CyDR / CySAAS) | SRO (Senior Responsible Owner) | Platform Admin |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Register Programme / Systems & Smart Triage | **R/W** (Owned) | R (Assigned) | R (Domain) | R (All) | R (Portfolio) | R/W |
| Answer Controls & Upload Evidence Docs | **R/W** (Drafts) | **R/W** (Delegated Ctrls) | R (Read-Only) | R (Read-Only) | R (Read-Only) | R |
| Confirm AI `auto-drafted` Fields & Submit Snapshot | **Yes** | Delegated Only | No | No | No | No |
| Use **Delivery Team Co-Pilot** (Drafting & Doc Pre-Check) | **Yes** (Write Drafts) | **Yes** (Delegated) | No | No | No | No |
| Run **Assessor AI Bot** & Edit Draft Gap Packs | No | No | **Yes** | **Yes** | No | No |
| 1-Click **Dispatch Remediation Pack** to Project Lead | No | No | **Yes** | **Yes** | No | No |
| Record 1LA/2LA Control Verdicts & Independent Audit | No | No | **1LA Verdict** | **2LA Verify / Escalate** | No | No |
| Use **SRO Portfolio Advisor Chatbot** | No | No | Scoped Portfolio | Full Portfolio | **Owned Portfolio** | Full |
| Sign Off **Statement of Assurance (SoA)** & **RBCs** | No | No | Recommend Only | Endorse / Escalate | **Approve / Reject** | No |
| Export Sanitized **OSCAL 1.1.2 Package** | Assigned | No | **Yes** | **Yes** | **Yes** | **Yes** |
| Manage Policy Catalog, Control Baselines & RBAC/ABAC | No | No | Read | Propose | Read | **R/W** |

### 3.2 ABAC Compartment & Handling Enforcement
Every system, document, and audit finding carries structured **Attribute-Based Access Control (ABAC)** metadata aligned to UK Government Security Classifications and NATO STANAG 4774 semantics:
- **`classification_tier`:** `OFFICIAL` | `OFFICIAL-SENSITIVE`
- **`branch_scope`:** `ARMY` | `NAVY` | `RAF` | `CYBER` | `SPACE` | `JOINT`
- **`programme_id` & `compartment_tags[]`:** e.g., `["UK-EYES-ONLY", "COMMERCIAL-IN-CONFIDENCE", "LOCSEN-MARITIME"]`

Enforcement happens at **three independent layers** (defence-in-depth):
1. **API Gateway / Middleware:** Validates Defence Gateway OIDC JWT claims (`roles`, `clearance`, `authorised_branches`, `authorised_compartments`, `owned_system_ids`).
2. **PostgreSQL Row-Level Security (RLS):** Every DB connection sets session parameters (`SET LOCAL app.user_id = ...; SET LOCAL app.compartments = ...`) so no query—human or AI tool—can ever read rows outside the caller's authorised compartments.
3. **ADK Agent Tool & RAG Layer:** Every `pgvector` similarity search and portfolio aggregation tool executes inside the authenticated user's RLS DB transaction, guaranteeing that the **SRO Chatbot** or **Delivery Co-Pilot** can never synthesize or leak data from unauthorised systems or compartments.

### 3.3 End-to-End Closed Assurance Loop

```mermaid
sequenceDiagram
    autonumber
    actor Lead as Delivery Lead / SME
    participant CoPilot as Delivery Co-Pilot (ADK)
    participant DocPipe as Doc AI & Staleness Engine
    participant Core as Aegis Core API & DB
    participant AssessBot as Assessor AI Bot (ADK)
    actor Assessor as 1LA / 2LA Assessor
    actor SRO as SRO & SRO Chatbot

    Lead->>CoPilot: Describe system or select Parent Programme
    CoPilot->>Core: Apply Programme Inheritance + Smart Triage Tags
    Core-->>Lead: Scoped Controls (e.g. 68/108) + Required Doc Checklist
    Lead->>Core: Upload HLD, ITHC, DPIA, SBOM (PDF/DOCX/JSON)
    Core->>DocPipe: Pub/Sub DocumentUploaded event
    DocPipe->>Core: Store parsed chunks, embeddings, clause mappings & staleness flags
    Lead->>CoPilot: Ask for help answering controls & checking doc gaps
    CoPilot-->>Lead: Auto-drafted answers (provenance=auto-drafted) + exact doc gaps with page citations
    Lead->>Core: Confirm fields, fix flagged doc gaps & click Submit
    Core->>Core: Freeze immutable Submission Snapshot (vN)
    Core->>AssessBot: Pub/Sub SubmissionCreated event
    AssessBot->>Core: Cross-check Snapshot x Docs x Policy Corpus x Live CySOC/Tenable Telemetry
    AssessBot-->>Assessor: Draft Gap & Remediation Pack + Dual-Party Mitigations (HITL Pause)
    Assessor->>Core: Review/Edit findings & click 1-Click Dispatch
    Core-->>Lead: Push linked Remediation Tasks into Workspace + Teams/Email Brief
    Lead->>Core: Remediate gaps, upload updated docs & re-submit (vN+1)
    Assessor->>Core: Record 1LA/2LA Verification & Recommend SoA
    SRO->>SRO: Interrogate Portfolio via SRO AI Chatbot & Blindspot Dashboard
    SRO->>Core: Sign off time-bound Statement of Assurance (SoA) / Risk Balance Case (RBC)
    Core->>Core: Append KMS-signed hash-chained entry to Audit Trail
```

---

## 4. Canonical Domain Model & Data Architecture

### 4.1 Unified 3-Layer Assurance Hierarchy & Inheritance

To eliminate registration confusion—especially for teams managing multiple related systems—Aegis CAAT structures assurance into three deterministic layers:

1. **Layer 1 — Programme & Platform Registration + Smart Triage:**
   - A **Programme / Hosting Platform** (e.g., *MODCloud Official Landing Zone*, *Type 26 Fleet Platform*) can hold pre-assured **Inheritable Controls** and **Shared Evidence Documents** (e.g., Platform HLD, Shared SOC Monitoring Policy).
   - When a user registers a new **System** (or multiple systems under a Programme) via Aegis's conversational Front Door, they select a **Service Branch** (`Army`, `Navy`, `RAF`, `Cyber`, `Space` + `Joint`), link an optional **Parent Programme/Platform**, and confirm **6 Architectural Smart Triage Tags** (`MOD_CLOUD_OS`, `CROSS_DOMAIN_DIODE`, `TACTICAL_EDGE`, `AIRGAPPED_CRYPTO`, `LEGACY_SCADA`, `DEVSECOPS_PIPELINE`).
   - Deterministic scoping rules immediately classify every one of the 108 baseline controls as:
     - `APPLICABLE` (requires system-specific attestation + evidence)
     - `INHERITED_VERIFIED` (automatically satisfied by Parent Programme/Platform — turns `INHERITED_STALE` if parent SoA/doc expires!)
     - `AUTO_NOT_APPLICABLE` (excluded by architecture tag, with transparent policy rationale)

2. **Layer 2 — Granular Controls (108-Control / 10-Domain Baseline) & Document Checklist:**
   - The 10 Assurance Domains (`GOV`, `AST`, `IAM`, `NET`, `EPP`, `CRY`, `SOC`, `SUP`, `INC`, `PHY`) contain weighted controls (`weight: 1|2|3`) tagged with authoritative references (`JSP 440`, `JSP 604`, `NCSC CAF`, `DefStan 05-138`, `HMG IAS5`, `CIS v8`) and mapped to required **Evidence Artefact Types** (e.g., `HLD`, `ITHC`, `DPIA`, `SBOM`, `RBC`, `DR_PLAN`).
   - Every control answer tracks **Aegis Provenance** (`empty` | `auto-drafted` | `confirmed`), **SME Delegation** (`delegated_to_user_id`, `due_date`, `instructions`), **Evidence Links** (pointing to specific uploaded document chunks/pages), and **Live Telemetry Alerts** (CySOC/Tenable/CI-CD).

3. **Layer 3 — 7 UK MOD JSP 440 Leaflet 5C SbD Principles & Statement of Assurance (SoA):**
   - Each granular control maps cleanly to one primary **JSP 440 SbD Principle (`SbD-P1`..`SbD-P7`)**.
   - Principle maturity (`0.0–5.0`) and RAG status (`GREEN >= 4.0`, `AMBER >= 3.0`, `RED < 3.0`) are **computed deterministically** from underlying control compliance, assessor verification, document freshness, and telemetry contradictions—never hand-typed sliders disconnected from evidence!

### 4.2 Mathematical Scoring & Blindspot Rules (Unified Single Source of Truth)

For any system $S$ over its scoped control set $C_{\text{app}} = \{c \in C : \text{scope}(c) \neq \text{AUTO\_NOT\_APPLICABLE}\}$ with weights $w_c \in \{1,2,3\}$:

- **Self-Attested Score (`self_attested_pct`):**
  - `COMPLIANT` or `INHERITED_VERIFIED` $= 1.0 \cdot w_c$, `PARTIAL` $= 0.5 \cdot w_c$, `NON_COMPLIANT` / `UNANSWERED` $= 0$.
  $$\text{SelfAttested}(S) = \text{round}\left(100 \times \frac{\sum_{c \in C_{\text{app}}} \text{claim\_factor}(c) \cdot w_c}{\sum_{c \in C_{\text{app}}} w_c}\right)$$
- **Assessor-Verified Effective Score (`verified_effective_pct`):**
  - Only controls with `assessor_verdict = APPROVED` (or `INHERITED_VERIFIED` from a valid parent SoA) AND **no unresolved telemetry discrepancy** AND **no expired mandatory evidence** receive full `1.0` credit.
  - Controls with an active **time-bound RBC** covering a telemetry discrepancy receive `0.5` credit (flagged visibly as `RISK_ACCEPTED_TIMEBOUND` rather than hiding risk or staying permanently deadlocked).
  - Controls with an **unresolved CySOC/Tenable contradiction** or **expired mandatory artefact** are forced to `0.0` effective credit regardless of self-attestation.
- **Canonical Blindspot Flag (`is_blindspot`):**
  - Unified across KPIs, Bottleneck Register, and 4-Quadrant Scatter Matrix:
  $$\text{is\_blindspot}(S) \iff \text{SelfAttested}(S) \ge 75 \;\land\; \bigl(\text{ActiveCriticalCVEs}(S) \ge 4 \;\lor\; \text{UnresolvedDiscrepancies}(S) \ge 2\bigr)$$
- **Discrepancy-Override Heatmap Rule:** Any `(Defence Domain × Assurance Domain)` cell containing $\ge 1$ `UNRESOLVED` telemetry discrepancy renders in **Rose/Flagged** state with an explicit `{N} Flag` badge even if its average percentage is $\ge 85\%$.

### 4.3 Core Entity-Relationship Diagram

```mermaid
erDiagram
    PROGRAMMES ||--o{ SYSTEMS : "hosts / inherits to"
    USERS ||--o{ SYSTEMS : "owns (SRO / Delivery Lead)"
    SYSTEMS ||--o{ SYSTEM_SCOPING_TAGS : "configured with"
    SYSTEMS ||--o{ CONTROL_RESPONSES : "has 108 baseline"
    CONTROLS ||--o{ CONTROL_RESPONSES : "defines"
    SBD_PRINCIPLES ||--o{ CONTROLS : "rolls up"
    SYSTEMS ||--o{ EVIDENCE_DOCUMENTS : "submits"
    EVIDENCE_DOCUMENTS ||--o{ DOCUMENT_CHUNKS : "parsed into pgvector"
    CONTROL_RESPONSES ||--o{ CONTROL_EVIDENCE_LINKS : "substantiated by"
    DOCUMENT_CHUNKS ||--o{ CONTROL_EVIDENCE_LINKS : "cited by"
    SYSTEMS ||--o{ TELEMETRY_ALERTS : "monitored by CySOC/Tenable"
    SYSTEMS ||--o{ SUBMISSION_SNAPSHOTS : "freezes versions"
    SUBMISSION_SNAPSHOTS ||--o{ ASSESSOR_REVIEWS : "audited via"
    ASSESSOR_REVIEWS ||--o{ AUDIT_FINDINGS : "identifies"
    ASSESSOR_REVIEWS ||--o{ REMEDIATION_TASKS : "dispatches dual-party"
    SYSTEMS ||--o{ POAM_CASES : "tracks risk balance / actions"
    SYSTEMS ||--o{ STATEMENTS_OF_ASSURANCE : "granted time-bound"
    SYSTEMS ||--o{ AUDIT_TRAIL_LEDGER : "hash-chained log"
```

### 4.4 Key PostgreSQL Schema Tables (`Cloud SQL PostgreSQL 16 + pgvector`)

| Table | Purpose & Key Columns |
|---|---|
| `programmes` | Parent capability/platform container (`id UUIDv7`, `name`, `branch`, `sro_user_id`, `classification_tier`, `compartment_tags TEXT[]`, `inheritable_soa_id`). |
| `systems` | Registered capability (`id`, `programme_id`, `code`, `name`, `branch`, `is_joint`, `lifecycle_stage`, `sro_user_id`, `delivery_lead_user_id`, `classification_tier`, `compartment_tags TEXT[]`, `profile_json JSONB` [12 Aegis fields with provenance], `self_attested_pct`, `verified_effective_pct`, `overall_sbd_maturity`, `is_blindspot`, `active_soa_id`, `last_architecture_change_at`). |
| `controls` & `sbd_principles` | Master framework catalog (`SbD-P1`–`SbD-P7`; 10 domains; 108 controls with `weight`, `required_if_any_tags`, `excluded_if_tags`, `required_doc_types`, `policy_refs`). |
| `control_responses` | Per-system live working answers (`system_id`, `control_id`, `scope_state` [`APPLICABLE`/`INHERITED_VERIFIED`/`INHERITED_STALE`/`AUTO_NOT_APPLICABLE`], `claim_status`, `answer_text`, `provenance` [`empty`/`auto-drafted`/`confirmed`], `delegated_to_user_id`, `delegation_due_at`, `delegation_note`, `latest_verdict`, `updated_by`, `updated_at`). |
| `evidence_documents` | Submitted project artefacts (`id`, `system_id`, `programme_id`, `doc_type` [`HLD`/`ITHC`/`DPIA`/`SBOM`/`RBC`/`DR_PLAN`/`SAFETY_CASE`], `title`, `version`, `gcs_uri`, `sha256`, `mime_type`, `issued_at`, `expires_at`, `freshness_status` [`CURRENT`/`EXPIRING_SOON`/`EXPIRED`/`ARCH_DRIFT_STALE`], `parse_status`, `gap_score`, `uploaded_by`). |
| `document_chunks` & `policy_chunks` | Section/page-indexed text chunks with `embedding vector(768)` (`HNSW` index), `page_number`, `section_heading`, `clause_code`, `compartment_tags` for RLS-filtered hybrid BM25 + semantic retrieval. |
| `submission_snapshots` | Immutable JSONB + manifest freeze created when Delivery Lead clicks **Submit** (`id`, `system_id`, `revision_no`, `lifecycle_stage`, `snapshot_hash`, `profile_snapshot`, `responses_snapshot`, `document_manifest`, `telemetry_snapshot`, `submitted_by`, `submitted_at`). |
| `assessor_reviews` & `remediation_tasks` | 1LA/2LA audit session bound to a `submission_snapshot_id` (`ai_draft_json`, `assessor_decision`, `dispatched_at`, `dispatched_by`) plus dual-party `remediation_tasks` (`party` [`PROJECT_LEAD`/`ASSURER`], `priority`, `control_id`, `document_id`, `status` [`OPEN`/`IN_PROGRESS`/`ADDRESSED`/`VERIFIED`], `due_at`). |
| `poam_cases` & `statements_of_assurance` | Formal **Risk Balance Cases (RBC)** (`waives_telemetry_alert_id`, `compensating_controls`, `sro_signed_by`, `expires_at`) and time-bound **Statements of Assurance (SoA)** (`status` [`VALID`/`EXPIRING_SOON`/`RISK_ACCEPTED`/`ESCALATED`/`REVOKED`], `valid_from`, `valid_until`, `sro_rationale`). |
| `telemetry_alerts` | Normalized CySOC/Tenable/CI-CD observations (`system_id`, `control_id`, `source`, `severity`, `finding_title`, `observed_value`, `expected_value`, `cve_ids[]`, `status` [`ACTIVE`/`WAIVED_BY_RBC`/`RESOLVED`], `first_seen_at`, `last_seen_at`). |
| `audit_trail_ledger` | Append-only governance ledger (PostgreSQL `REVOKE UPDATE, DELETE`) storing `seq_no`, `actor_id`, `actor_role`, `action_type`, `entity_ref`, `rationale`, `prev_hash`, `entry_hash`, and `kms_signature`. |

### 4.5 Assurance Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Initiation: Register System + Smart Triage
    Initiation --> Drafting: Auto-Scope Controls & Inheritance
    Drafting --> Drafting: AI Pre-Check / Upload Docs / Delegate SMEs
    Drafting --> SubmittedSnapshot: Delivery Lead Confirms & Submits (Freeze vN)
    SubmittedSnapshot --> AiPreAudit: Pub/Sub triggers Assessor AI Bot
    AiPreAudit --> AssessorReview: Draft Gap Pack Ready (HITL Pause)
    AssessorReview --> RemediationLoop: 1-Click Dispatch Gap Pack to Project Lead
    RemediationLoop --> SubmittedSnapshot: Project Lead Fixes Gaps & Re-submits (vN+1)
    AssessorReview --> AwaitingSroSignOff: 1LA/2LA Verified & Recommended
    AwaitingSroSignOff --> AssuredLive: SRO Signs Time-Bound SoA (or SoA + RBC)
    AwaitingSroSignOff --> Escalated: SRO Rejects / 2LA Escalates Risk
    Escalated --> RemediationLoop: Action Plan Issued
    AssuredLive --> RenewalRequired: Doc/SoA/RBC Expiry (<=30d) or cATO Drift Alert
    RenewalRequired --> Drafting: Delta Re-Assurance Cycle
```

---

## 5. Document Intelligence, Staleness Engine & Evidence Pipeline

### 5.1 Multimodal Ingestion & Clause-Level Grounding Pipeline

To deliver accurate, page-cited gap feedback across heterogeneous MOD engineering artefacts (PDFs, Word documents, Visio/PNG network diagrams, and CycloneDX 1.6 JSON SBOMs), ingestion runs asynchronously outside the request path:

```mermaid
flowchart LR
    U["Project Lead Upload (PDF/DOCX/Diagram/SBOM)"] --> API["Core API (Virus Scan + SHA-256)"]
    API --> GCS["Cloud Storage Vault (CMEK + Versioning)"]
    GCS --> PS["Pub/Sub: doc.uploaded"]
    PS --> W["Cloud Run Doc Worker"]
    W --> DAI["Google Document AI (Layout + OCR + Tables)"]
    W --> VIS["Vertex AI Gemini Multimodal (Architecture Diagrams)"]
    W --> SBOM["CycloneDX 1.6 Parser (CVE + License Check)"]
    DAI --> CH["Structure-Aware Chunker (Headings, Pages, Clauses)"]
    VIS --> CH
    SBOM --> CH
    CH --> EMB["Vertex AI Embeddings -> pgvector"]
    CH --> GAP["Clause-to-Control Gap Evaluator (Vertex AI)"]
    GAP --> DB["Cloud SQL: Gaps, Citations & Freshness Status"]
    DB --> UI["Real-Time SSE Update to Workspace"]
```

- **Structure-Aware Chunking:** Replaces Aegis's fragile `\n{2,}` paragraph split with Document AI Layout Parser output, preserving document hierarchy (`Section 4.2 > Encryption at Rest`), tables, exact `page_number`, and bounding-box references.
- **Multimodal Architecture Diagram Analysis:** Network/HLD diagrams embedded in PDFs or uploaded as PNG/SVG are analyzed by Gemini multimodal capabilities to verify boundary controls (e.g., presence of MFA gateways, logging sinks, encryption boundaries, or conflicting external egress paths against Smart Triage tags).
- **Automated Evidence-to-Control Gap Mapping:** Upon ingestion, the Document Worker maps extracted claims against the system's applicable control set and MOD Policy Corpus (`JSP 440`, `JSP 604`, `NCSC CAF`), outputting structured findings per required control:
  - `SUFFICIENT` (cited excerpt directly satisfies criteria)
  - `PARTIAL` (mentions control area but omits required proof, e.g., key rotation frequency or failover SLA)
  - `MISSING` (required artefact or clause completely absent)
  - `CONTRADICTORY` (document conflicts with self-attested answer, another document, or live CySOC telemetry)

### 5.2 Dual Staleness Detection Engine
Out-of-date documentation is caught automatically by a scheduled Cloud Scheduler + Pub/Sub Staleness Worker checking **two dimensions**:

1. **Calendar Expiry Staleness:**
   - Configurable policy TTLs per artefact type (e.g., `ITHC / Pen Test`: 12 months; `SoA`: 12 months; `RBC`: 90–180 days; `SBOM`: 30 days or per release; `DPIA / HLD`: 18 months).
   - Emits proactive warnings at **60 days**, **30 days** (`EXPIRING_SOON`), and marks `EXPIRED` on Day 0 (automatically dropping verified score and pushing alerts to the SRO Timeline & Project Lead Workspace).
2. **Architecture-Drift Staleness (`ARCH_DRIFT_STALE`):**
   - Compares each document's `issued_at` / `uploaded_at` timestamp against `systems.last_architecture_change_at` (triggered whenever Smart Triage tags change, new interconnections are declared, or CI/CD cATO telemetry reports a major topology/runtime shift).
   - Example: *If a Delivery Team adds the `TACTICAL_EDGE` tag or deploys a new external API endpoint, an 8-month-old HLD or ITHC is immediately flagged `ARCH_DRIFT_STALE` ("Issued before Tactical Edge scope change — re-test or addendum required") even though its 12-month calendar expiry hasn't passed.*

### 5.3 Provenance-Protected Guided Drafting
Carried directly from `aegis-assurance-facilitator` and extended to both control answers and missing document sections:
- Every field and drafted document addendum carries provenance: `empty` | `auto-drafted` | `confirmed`.
- AI may write `auto-drafted` text grounded in uploaded documents/chat notes and **may never silently overwrite a `confirmed` field** unless the user explicitly clicks *Accept Revision* or issues an explicit plain-English override command.
- **Honest Grounding Invariant (Code-Enforced):** If no policy/evidence passages meet retrieval similarity thresholds, backend schema validators forcibly strip citation arrays to `[]` and tag outputs `PROVISIONAL_UNGROUNDED` — eliminating fabricated JSP/policy references in code, not merely via prompting.

---

## 6. Multi-Agent AI Architecture (Google ADK on Vertex AI)

### 6.1 Orchestration Topology & Safety Guardrails

All three AI personas are built using the **Google Agent Development Kit (ADK)** running on Cloud Run in `europe-west2`, backed by **Vertex AI Gemini endpoints with Zero Data Retention (ZDR)** and no model training on MOD data. Model selection is externalized to environment configuration (verified against the `europe-west2` Vertex AI model catalog at deployment time):
- **Gemini Pro-Class Model:** Deep multimodal audit reasoning, document-vs-policy clause gap analysis, skeptical Assessor pre-audit, and complex portfolio risk synthesis.
- **Gemini Flash-Class Model:** Low-latency Delivery Co-Pilot chat turns, Smart Triage recommendations, quick summarization, and structured JSON extraction.

```mermaid
flowchart TD
    UI["Aegis CAAT Frontend (SSE / REST)"] --> GW["API Gateway (Defence Gateway OIDC + ABAC)"]
    GW --> RUN["ADK Agent Runtime on Cloud Run (europe-west2)"]
    subgraph Guardrails ["Runner-Wide ADK Guardrails (safety-plugins)"]
        MA["Model Armor (Prompt Injection & Classification Guard)"]
        RLS["ABAC / PostgreSQL RLS Context Injector"]
        CIT["Code-Enforced Citation & Provenance Validator"]
    end
    RUN --- Guardrails
    RUN --> A1["Agent 1: Delivery Team Co-Pilot"]
    RUN --> A2["Agent 2: SRO Portfolio Advisor"]
    RUN --> A3["Agent 3: Assessor Audit & Reporting Bot"]
    PS["Pub/Sub: SubmissionCreated"] --> A3
    A1 & A2 & A3 --> TOOLS["Typed ADK Toolset (SQL Portfolio Queries, pgvector RAG, Telemetry Reader, Task/Draft Writers)"]
    TOOLS --> DB["Cloud SQL PostgreSQL + pgvector (RLS Enforced)"]
    TOOLS --> VAI["Vertex AI Gemini (europe-west2, VPC-SC, Zero Data Retention)"]
```

**ADK Reference Patterns Adopted (from `google/adk-recipes`):**
- **`safety-plugins`:** Runner-wide `BasePlugin` wrapping all 3 agents with **Model Armor** to block prompt injection hidden inside uploaded PDFs/SBOMs, prevent cross-compartment data probing, and warn if a user accidentally pastes text carrying `SECRET` / `TOP SECRET` markings into `OFFICIAL-SENSITIVE` fields (immediately blocking persistence and raising a security hygiene banner).
- **`rag-vector-search`:** Grounded hybrid search (BM25 lexical + `pgvector` semantic) over MOD policy corpus and system evidence documents.
- **`ambient-expense-agent`:** Event-driven headless Pub/Sub ADK workflow for **Agent 3** (runs deterministic checks + LLM pre-audit on every new Submission Snapshot, then cleanly pauses at a durable HITL gate awaiting human Assessor approval before dispatching reports).
- **`deep-search`:** Iterative retrieve → cross-check → critique → cite loop used by **Agent 3** when auditing multi-document packs.
- **`ambient-quality-agent` (AQuA):** Scheduled observability and quality evaluation over anonymized agent traces in BigQuery Agent Analytics.

### 6.2 Detailed Specification of the Three AI Agents

#### Agent 1: Delivery Team Co-Pilot (`delivery_copilot_agent`)
- **Audience:** System Owners / Delivery Leads & SME Contributors.
- **Primary Objective:** Eliminate blank-page friction, guide accurate control responses, explain MOD policy jargon in plain English, and surface document shortfalls *before* Assessor submission.
- **Scoped ADK Tools:**
  - `get_system_context(system_id)` — reads profile, inheritance tree, scoped controls, document freshness, and open Assessor remediation tasks.
  - `search_policy_corpus(query, branch, domains)` — retrieves grounded JSP 440 / JSP 604 / NCSC CAF clauses.
  - `search_system_evidence(system_id, query)` — retrieves page-cited excerpts from uploaded project docs.
  - `propose_triage_tags(architecture_notes)` — suggests Smart Triage tags with justifications.
  - `draft_control_patch(system_id, patches[])` — writes strictly `provenance='auto-drafted'` suggestions (refuses to overwrite `confirmed` fields without explicit override).
  - `run_pre_submission_gap_check(system_id)` — simulates Assessor screening to highlight missing answers, unconfirmed drafts, weak/stale documents, and active CySOC contradictions.
- **Structured Output Contract:** `{ assistant_message, highlighted_risks[], follow_up_questions[], field_patches[], control_patches[], document_gap_callouts[], citations[] }`.

#### Agent 2: SRO Portfolio Advisor Chatbot (`sro_advisor_agent`)
- **Audience:** Senior Responsible Owners (SROs) & 2LA Leadership.
- **Primary Objective:** Let an SRO ask natural-language executive questions across *all* systems they own (e.g., *"Which of my Royal Navy systems are at highest risk of losing SoA in the next 60 days, what's causing the gaps, and what mitigations get us back to Green fastest?"*).
- **Strict Read-Only Invariant:** Zero write tools against assurance state or approvals. All decisions (SoA sign-off, RBC approval) occur via explicit human-clicked UI actions logged to the KMS-signed audit ledger.
- **Scoped ADK Tools (strictly RLS-bound to SRO's authorised portfolio):**
  - `query_portfolio_posture(filters)` — deterministic SQL aggregations (Self-Attested vs. Verified scores, blindspots, SbD maturity, SoA/doc expiries).
  - `inspect_system_risk_dossier(system_id)` — pulls critical gaps, active CySOC/Tenable contradictions, stale artefacts, and open PoA&Ms/RBCs.
  - `recommend_mitigations(system_id, gap_ids[])` — cross-references existing planned mitigations (`remediation_tasks` / `poam_cases`) against MOD policy compensating controls and successful mitigations from sibling systems in the portfolio.
  - `simulate_mitigation_impact(system_id, hypothetical_closures[])` — deterministic **"What-If" calculator** showing exactly how closing specific gaps or approving a time-bound RBC moves Verified Score, SbD maturity, and Blindspot Quadrant position.
  - `draft_governance_rationale(system_id, decision_type)` — drafts concise SoA or Risk Balance Case rationale text to pre-fill the SRO sign-off dialog (requires explicit human review & submit).

#### Agent 3: Assessor (1LA / 2LA) Audit & Automated Reporting Bot (`assessor_audit_agent`)
- **Audience:** 1LA Assessors & 2LA CyDR / CySAAS Auditors.
- **Primary Objective:** Cut assessor review effort by >60% by automatically identifying evidence/answer/telemetry discrepancies on every submission and automating crisp, actionable remediation reporting back to Project Leads.
- **Execution Pattern (Two-Stage + HITL Gate):**
  1. **Triggered Automatically on `SubmissionCreated` (Pub/Sub):** Runs deterministic baseline checks (missing docs, expired artefacts, unconfirmed `auto-drafted` fields, active CySOC contradictions, stale inherited controls) followed by a skeptical Gemini Pro-class deep audit (`deep-search` pattern) cross-examining:
     - *Claimed Control Answers* **vs.** *Actual Uploaded Evidence Passages* (catching unsupported claims)
     - *Uploaded Evidence Passages* **vs.** *Applicable Policy Clauses* (catching policy shortfalls)
     - *Self-Attestations* **vs.** *Live CySOC/Tenable/CI-CD Telemetry* (catching green-watermelon blindspots)
     - *Internal Technical Contradictions* (e.g., claiming air-gapped posture while HLD diagram shows external SaaS API egress)
  2. **Generates Draft Gap & Remediation Pack:**
     - Executive Synthesis & Recommended Decision (`Approve`, `Approve with Conditions`, `Return for Remediation`, `Escalate to 2LA/SRO`)
     - Ranked `audit_findings[]` with severity, exact document page citations, policy clause references, and telemetry evidence
     - **Dual-Party Mitigations (from Aegis):**
       - *Project Lead Remediation Actions* (concrete fix, target control/doc, priority: `Immediate` / `Pre-Gate` / `Continuous`, suggested due date)
       - *Assessor Governance Controls* (verification test required, oversight condition, suggested RBC scope)
     - Ready-to-send **Project Lead Remediation Brief** (clear, jargon-free action summary).
  3. **Human-Gated 1-Click Dispatch:** Human Assessor inspects findings in the Review Workbench, edits/deletes/adds custom items, and clicks **Approve & Dispatch to Project Lead**. Only then does the backend:
     - Commit the audit record to the immutable ledger
     - Push every Project Lead Mitigation into the Delivery Team's live Workspace as linked `remediation_tasks` / `poam_cases`
     - Dispatch the formatted Remediation Brief via Email / Microsoft Teams Adaptive Card.

### 6.3 AI Evaluation & Quality Flywheel
Before promoting any prompt, tool, or model update to production, CI/CD runs **`agents-cli eval`** against a curated synthetic UK MOD golden evaluation suite measuring:
- **Citation Faithfulness (`>= 0.98`):** Zero fabricated JSP/policy codes or page numbers.
- **Contradiction Detection Recall (`>= 0.95`):** Correctly flags planted CySOC telemetry blindspots and expired ITHC/HLD drift.
- **ABAC Isolation (`1.00` — hard fail):** Zero cross-compartment or unauthorised system leakage across adversarial SRO Chatbot probes.
- **Classification Hygiene (`1.00` — hard fail):** Model Armor reliably rejects inputs containing `SECRET` / `TOP SECRET` markings.

---

## 7. UX Architecture, Visual Design System & Executive Dashboards

### 7.1 Visual Design System (GOV.UK Design System — `v1.1.0` / `ADR-0004`)
- **Theme Foundation (`design-system.service.gov.uk`):** Strictly light-first UK Government digital service styling: `#ffffff` pure white canvas, `#f3f2f1` light grey secondary panels/table headers, `#b1b4b6` hairline borders, `#0b0c0c` primary body text (`19.6:1` contrast), `#505a5f` secondary text, and crisp `0px` square geometry across buttons, cards, tags, and `2px solid #0b0c0c` form inputs.
- **GOV.UK Header, Phase Banner & Service Navigation:**
  - Full-width **`#0b0c0c` GOV.UK Black Crown Header** featuring the official Tudor Crown SVG + `GOV.UK` logotype, service title (`Aegis CAAT`), and signature **`10px` solid `#1d70b8` GOV.UK Blue bottom border**.
  - **GOV.UK Service Navigation Bar** (`#f3f2f1` with `4px` `#1d70b8` active tab underlines) + live ABAC persona switcher.
  - **GOV.UK Phase & Classification Banner:** `#1d70b8` `BETA` tag alongside persistent **`OFFICIAL-SENSITIVE // UK EYES ONLY`** handling reminder (*never enter SECRET / TOP SECRET material*).
  - **GOV.UK Crown Copyright Footer** (`#f3f2f1`, `1px solid #b1b4b6` top border) with Ministry of Defence Cyber Assurance attribution.
- **Official GOV.UK Interactive & Semantic Tokens:**
  - **Primary CTA:** `#00703c` GOV.UK Green with `2px solid #002d18` bottom shadow (hover `#005a30`).
  - **Secondary CTA:** `#f3f2f1` with `#0b0c0c` text and `2px solid #929191` bottom shadow.
  - **Warning / Destructive:** `#d4351c` GOV.UK Red (`2px solid #55150b` shadow).
  - **Links & Keyboard Focus:** `#1d70b8` underlined links (`#003078` hover) and signature **GOV.UK Yellow `#ffdd00` focus highlight** (`box-shadow: 0 -2px #ffdd00, 0 4px #0b0c0c`) across every interactive control.
  - **GOV.UK Semantic Tags (never color-only):** Green (`#cce2d8`/`#005a30`), Red (`#f6d7d2`/`#942514`), Yellow (`#fff7bf`/`#594d00`), Blue (`#d2e2f1`/`#144e81`), Purple (`#ebd3e8`/`#3d2375`), Grey (`#eeefef`/`#383f43`).
  - **Inset Text & Notification Banners:** Thick `10px` left border (`#1d70b8` / `#00703c` / `#d4351c` / `#b1b4b6`) for governance alerts, telemetry contradictions, and guidance callouts.
- **Typography:** Humanist GOV.UK sans-serif (`"GDS Transport", "DM Sans", Arial, sans-serif`) for headings & prose, paired with `IBM Plex Mono` (`tabular-nums`) for control IDs, percentages, CVE counts, SbD maturity scores, policy codes, and cryptographic hashes.
- **Domain Identity:** Retains all 5 UK Defence Branch photographic assets and geometric 32×32 SVG insignias (`Army`, `Navy`, `RAF`, `Cyber`, `Space` + `Joint`) framed cleanly in GOV.UK square cards.

### 7.2 Primary Application Views & Component Map

The GOV.UK Crown Header + `#f3f2f1` Service Navigation bar (`Front Door`, `Executive Portfolio`, `Facilitator Workspace`, `Assessor Workbench`) hosts four core workspaces plus the slide-over `SRO AI` drawer:

#### View 1 — Front Door & Multi-System Programme Hub (`aegis` + `uk-defence-cyber` + `v1.4.0` Guidance)
- **Programme & Branch Launch Grid:** Aegis's 6-column asymmetric photographic bento (`Army`, `Navy`, `RAF` 3-up; `Cyber`, `Space` 2-up) plus a **"Register Under Existing Programme"** fast-path so multi-system teams immediately inherit parent controls & shared documents.
- **Inline Smart Triage Wizard:** Conversational intake or 6-tag architectural selector (`MOD_CLOUD_OS`, `TACTICAL_EDGE`, `DEVSECOPS_PIPELINE`, etc.) showing live baseline reduction (e.g., *"31 controls auto-inherited from MODCloud + 18 Auto-N/A → only 59 controls needed"*).
- **Personal Action Strip:** Quick cards for `"My Systems"`, `"My SME Delegations (N)"`, and `"Assessor Remediation Tasks Waiting (N)"`.
- **Bottom Guidance & Reference Links (`v1.4.0`–`v1.5.0` / `ADR-0006`–`ADR-0007`):** GOV.UK-styled link strip at the bottom of the Front Door page linking straight to the **Glossary of Defence Cyber Assurance Terms (`#glossary`)** (searchable A–Z catalog with category filters) and **Frequently Asked Questions (`#faq`)** (GOV.UK Accordion Q&A enriched with contextual links to verified UK MOD / GOV.UK / NCSC / ICO / NIST policies, a **5-Step "How to Fill In a Submission" Guide**, a Required Assurance Documents & Freshness matrix, and grounded MODNET policy excerpts).

#### View 2 — Facilitator Assessment Workspace (`aegis` + `uk-defence-cyber`)
- **Desktop Viewport-Locked 12-Column Split Layout:**
  - **Left 5 Columns (`CopilotPane`):** Persistent **Delivery Team Co-Pilot** with streaming chat, branch starter chips, follow-up question cards, and a 1-click **"Run AI Pre-Submission Gap Check"** button.
  - **Right 7 Columns:**
    - Top Compact **7-Principle JSP 440 SbD Readiness Strip** (replaces Aegis's 6 tiles with authentic `SbD-P1`–`SbD-P7` live maturity tiles; clicking filters below).
    - Segmented Workspace Tabs:
      1. **System Profile & Smart Triage** (Aegis's 12-field form with `Empty / Auto-drafted / Confirmed` badges + `Confirm All Drafted`).
      2. **Scoped Controls (10-Domain)** (`uk-defence-cyber`'s domain progress drawer, Smart Accordion Compression, inline CySOC Discrepancy alerts, SME Delegation modal, and linked evidence chips).
      3. **Evidence Documents & Gap Checker** *(NEW)* — Required artefact checklist, drag-and-drop upload, live freshness badges (`Current` / `Expiring 24d` / `Arch-Drift Stale`), AI clause-level gap scorecard per document, and *"Draft Missing Section"* button.
      4. **Assessor Feedback & Remediation Inbox** *(NEW)* — Structured remediation tasks pushed by 1LA/2LA Assessors, deep-linking directly to the offending control or document with status toggles (`Open → Addressed`) that feed straight into the next submission snapshot.

#### View 3 — SRO & Executive Portfolio Dashboard (GOV.UK Design System + `uk-defence-cyber` + `mod-caat` + `v1.2.0` TLB Spider)
- **Dashboard-Local Filter Bar:** Filter live by **Top Level Budget (TLB)**, Programme, Service Branch, Lifecycle Stage, SoA Status, Blindspot-Only, or free-text search (no longer tied strictly to switching personas!).
- **1. Sovereign Command Posture Hero (12-col split: 7/5):**
  - Dual Radial Posture Gauges: **Assessor-Verified Effective Posture %** alongside **Self-Attested Posture %** (immediately exposing any trust gap) + **5-Domain Horizontal Readiness Strip** (turns red whenever active discrepancies exist).
  - Direct CTA buttons: **`Interrogate portfolio with SRO AI`** (opens slide-over chatbot scoped to the current dashboard filter), `Export CSV / JSON`, and `Reset Seed`.
- **2. 4-Column Precision KPI Strip:**
  - *Portfolio Systems* (`N Assured / M Total` + Programme grouping)
  - *Verified vs. Self-Attested Score* (plus mean JSP 440 SbD Maturity `/5.0`)
  - *Active Blindspots & CySOC Discrepancies* (red alert bar)
  - *Expiring SoAs, RBCs & Stale Docs (<=30d)* (amber countdown bar)
- **3. Interactive 3-Level TLB vs. Secure by Design (SbD) Spider Diagram (`v1.2.0` / `ADR-0005`):**
  - Maps all 7 UK MOD **JSP 440 Leaflet 5C SbD Principles (`SbD-P1`–`SbD-P7`, scale `0.0–5.0`, target polygon `4.0`)** with seamless breadcrumb drill-down strictly scoped by ABAC:
    - **Level 1 — Whole-Defence Overall Picture (`All TLBs`):** Plots the Defence Overall Mean + Target `4.0` baseline alongside toggleable overlays for each authorised TLB (**Army Command**, **Navy Command**, **Air Command**, **UK Strategic Command**, **DE&S / Defence Digital**) and clickable TLB summary cards.
    - **Level 2 — TLB / Command Area Drill-Down:** Compares the selected TLB's mean against Target `4.0` and overlays every individual project inside that TLB, paired with clickable mini-spider cards per system.
    - **Level 3 — Individual Project Spider Diagram:** Plots a single system's 7-principle verified profile against both its parent TLB average and Target `4.0`, marking discrepancy vertices in GOV.UK Red (`#d4351c`), with a full 7-principle breakdown panel and 1-click drill-in to SRO AI, Facilitator Workspace, or SoA/RBC Sign-Off.
- **4. 5-Domain × 10-Control Assurance Heatmap (Discrepancy-Override RAG):**
  - Clicking a multi-system cell opens a compact picker listing the affected systems sorted by risk (fixing `uk-defence-cyber`'s silent single-system jump) before drilling into the workspace.
- **5. 4-Quadrant Blindspot Scatter Matrix + Selected System Telemetry Dossier (7/5 split):**
  - Self-Attested % (X) vs. Active Critical CVEs (Y), unified quadrant thresholds (`75%` / `4 CVEs`), collision-free labels, dashed blindspot rings, and keyboard-accessible quick-select pills.
  - Right-hand **Telemetry Dossier** adds a 1-click **`Interrogate This System in SRO AI`** button that pre-loads that system into the slide-over chatbot.
- **6. SoA, RBC & Document Expiry Timeline + Posture Velocity Trend:**
  - 90-day forward timeline showing upcoming Statement of Assurance renewals, Risk Balance Case expiries, and stale ITHC/HLD deadlines alongside a 6-month trend of Verified Posture & Mean Time-to-Assure.
- **7. Operational Bottleneck Register & Linked PoA&M / RBC Register:**
  - Risk-sorted multi-system table + filterable PoA&M/RBC table with 1-click drill-down into the SRO Sign-Off Modal or Assessor Workbench.
- **Slide-Over SRO AI Portfolio Advisor Drawer:**
  - Docked right-hand drawer with context pill (`ABAC Scope: N Systems`), executive quick-prompts (including TLB vs. SbD maturity comparisons), inline clickable citations linking directly to systems/documents, and *"Draft Risk Balance Case Rationale"* action.

#### View 4 — Assessor (1LA / 2LA) Review & Automated Reporting Workbench (`aegis` + `mod-caat` + `uk-defence-cyber`)
- **Left Priority Queue (4 cols):** Filter by `Awaiting Review`, `CySOC Contradictions`, `2LA Escalations`, `Branch`, or `System` (paginated, removing the 80-item cap). Badges show Snapshot version (`v3`), AI Pre-Audit status, Gap count, and Telemetry flags.
- **Right Split Audit Detail (8 cols):**
  - **Immutable Submission Banner:** Confirms locked Snapshot `vN` hash and timestamp.
  - **3-Way Triangulation Panel:** Side-by-side cards comparing (1) **Project Lead Attestation** (with provenance pill), (2) **Uploaded Document Evidence Citations** (clickable page excerpts & freshness status), and (3) **Live CySOC / Tenable Telemetry Observation**.
  - **Assessor AI Gap & Mitigation Pack:** Auto-populated by Agent 3 on submission; shows Findings, **Dual-Party Mitigations** (editable Project Lead Actions & Assurer Controls), and live preview of the formatted **Project Lead Remediation Brief**.
  - **Action Footer:** `Approve Control`, `Raise PoA&M / RBC`, **`Approve & 1-Click Dispatch Remediation Pack`** (pushes tasks + sends Email/Teams report), `Record 1LA/2LA Verification`, and `Escalate to SRO / 2LA` — all appending to the immutable hash-chained audit trail.

---

## 8. GCP Cloud Infrastructure, Security & Sovereign Architecture

### 8.1 Target GCP Architecture (`europe-west2` London)

```mermaid
flowchart TD
    USER["MOD Users (Defence Gateway SSO)"] --> ARMOR["Cloud Armor WAF + External HTTPS LB"]
    ARMOR --> IAP["Identity-Aware Proxy (OIDC/SAML Verification)"]
    IAP --> FE["Cloud Run: Web Frontend (React 19 SPA)"]
    IAP --> API["Cloud Run: Core Assurance API (FastAPI / Node)"]
    API --> ADK["Cloud Run: ADK Multi-Agent Service (3 Agents + Model Armor)"]

    subgraph VPC ["VPC Service Controls Perimeter (europe-west2 London)"]
        API & ADK --> SQL["Cloud SQL PostgreSQL 16 (Private IP + pgvector + RLS + HA)"]
        API & ADK --> GCS["Cloud Storage Vault (CMEK + Versioning + Object Lock)"]
        API --> PS["Cloud Pub/Sub (doc.uploaded, submission.created, telemetry.ingested, report.dispatch)"]
        PS --> DW["Cloud Run Worker: Document AI & Staleness"]
        PS --> TW["Cloud Run Worker: CySOC/Tenable/CI-CD Telemetry"]
        PS --> NW["Cloud Run Worker: Email / Teams Notification Dispatcher"]
        DW --> DAI["Google Document AI (eu multi-region / uk)"]
        DW & ADK --> VAI["Vertex AI Gemini & Embeddings (europe-west2, PSC, ZDR)"]
        SQL & GCS & API --- KMS["Cloud KMS (CMEK + Audit Ed25519 Signing Key)"]
        API & ADK --- SM["Secret Manager (Webhook / OIDC / Teams Secrets)"]
    end

    INT["Internal MOD Feeds (CySOC, Tenable, CI/CD)"] --> PSC["Private Service Connect / Interconnect"]
    PSC --> TW
    NW --> MSG["MOD Email / Microsoft Teams Webhook"]
    API & ADK & SQL --> OBS["Cloud Logging, Cloud Trace, Cloud Monitoring & BigQuery Agent Analytics"]
```

### 8.2 Security & UK MOD `OFFICIAL-SENSITIVE` Sovereign Controls

- **UK Data Residency & Perimeter:** All compute, Cloud SQL, Cloud Storage, KMS keys, and Vertex AI inference are strictly pinned to **`europe-west2` (London)** inside a **VPC Service Controls (VPC-SC)** perimeter to block data exfiltration.
- **Encryption (CMEK + Transit):** TLS 1.3 everywhere; mTLS / Private Service Connect between internal services; Customer-Managed Encryption Keys (**Cloud KMS CMEK**, 90-day rotation) encrypting Cloud SQL disks, Cloud Storage evidence buckets, and Pub/Sub topics.
- **Zero Data Retention on AI:** Vertex AI configured with Zero Data Retention (ZDR) and enterprise opt-out so no MOD prompts, answers, or uploaded engineering documents are logged by model providers or used for training.
- **Evidence Vault Integrity:** Cloud Storage bucket enables Object Versioning, Uniform Bucket-Level Access, ClamAV/malware scanning before indexing, and retention policies matching MOD audit compliance.
- **Immutable Governance Audit Trail:** Every submission snapshot, Assessor dispatch, SoA issuance, RBC waiver, and OSCAL export writes an append-only row in `audit_trail_ledger` hash-chained (`SHA-256(prev_hash || canonical_payload)`) and signed via **Cloud KMS Asymmetric Signing (`EC_SIGN_P256_SHA256` / `Ed25519`)**, mirrored to Cloud Audit Logs with a locked log sink.

### 8.3 Least-Privilege IAM Service Account Matrix

> [!CAUTION]
> No application or CI/CD service account may ever hold `roles/owner` or `roles/editor`. Every workload runs under its own dedicated GCP Service Account via Workload Identity / ADC (zero static JSON keys).

| Service Account | Attached Workload | Granular IAM Roles Granted |
|---|---|---|
| `sa-aegis-api` | Cloud Run Core API | `roles/cloudsql.client`, `roles/storage.objectUser` (evidence bucket only), `roles/pubsub.publisher`, `roles/cloudkms.signerVerifier`, `roles/secretmanager.secretAccessor` (scoped secrets), `roles/cloudtrace.agent` |
| `sa-aegis-agents` | Cloud Run ADK Multi-Agent Service | `roles/aiplatform.user`, `roles/modelarmor.user`, `roles/cloudsql.client`, `roles/storage.objectViewer` (evidence bucket only), `roles/cloudtrace.agent`, `roles/logging.logWriter` |
| `sa-aegis-doc-worker` | Cloud Run Document & Staleness Worker | `roles/documentai.apiUser`, `roles/aiplatform.user`, `roles/storage.objectViewer`, `roles/cloudsql.client`, `roles/pubsub.subscriber`, `roles/pubsub.publisher` |
| `sa-aegis-telemetry` | Cloud Run Telemetry Ingestion Worker | `roles/cloudsql.client`, `roles/pubsub.subscriber`, `roles/pubsub.publisher`, `roles/secretmanager.secretAccessor` (connector creds only) |
| `sa-aegis-notifier` | Cloud Run Notification Dispatcher | `roles/pubsub.subscriber`, `roles/secretmanager.secretAccessor` (SMTP/Teams webhook secret only), `roles/logging.logWriter` |

---

## 9. External Enterprise Integrations & OSCAL 1.1.2 Export Hook

### 9.1 Core MOD Internal Integrations

1. **Defence Gateway SSO (OIDC / SAML 2.0 via Identity-Aware Proxy):**
   - Federates MOD corporate identities; maps Entra ID / Defence Gateway security groups to Aegis CAAT roles (`SYSTEM_OWNER`, `SME`, `ASSESSOR_1LA`, `AUDITOR_2LA`, `SRO`, `ADMIN`) and ABAC claims (`branch_scope`, `compartment_tags`).
2. **Live Telemetry Ingestion (`CySOC / SIEM`, `Tenable / Vuln Scanners`, `CI/CD cATO`):**
   - Pull-based (scheduled Cloud Run Jobs over Private Service Connect) or authenticated push webhooks normalized onto `Pub/Sub: telemetry.ingested`.
   - Normalized `TelemetryEvent` schema: `{ source, system_code, external_finding_id, mapped_control_ids[], severity, title, observed_value, expected_value, cve_ids[], observed_at }`.
   - **Correlation Engine:** Automatically reconciles incoming findings against `control_responses` and active `poam_cases` (RBCs), recomputing `verified_effective_pct`, `is_blindspot`, and triggering `RenewalRequired` notifications if a live `Assured` system drifts into `RED`.
3. **Automated Notifications (Email / Microsoft Teams / Defence Notify):**
   - Triggered exclusively via `Pub/Sub: report.dispatch` for: (a) Human-approved **Assessor Gap & Remediation Packs** (Teams Adaptive Card + downloadable PDF/HTML summary + deep link into Workspace tasks), (b) **SME Control Delegations**, (c) **60/30/0-day SoA, RBC, and Document Expiry alerts**, and (d) **New Blindspot / cATO Drift escalations** to SROs.
4. **Supplier Artefact Handling (No External Portal):**
   - Per Decision **D7**, external contractors do **not** authenticate to Aegis CAAT. Internal MOD Delivery Leads upload supplier-provided CycloneDX 1.6 SBOMs, ITHC reports, and architecture packs directly into the Evidence Vault, where the Document Worker validates hashes, parses CVEs, and checks ISN 2025/02 compliance fields automatically.

### 9.2 Strict NIST OSCAL 1.1.2 Cross-Domain Export Hook (Future `SECRET` CDS Ready)

Preserving the strongest cross-domain discipline from `mod-caat`, Aegis CAAT ships a built-in **OSCAL 1.1.2 Assessment Results Compiler** so that if an `OFFICIAL-SENSITIVE` capability later needs its baseline assurance promoted into a `SECRET` High-Side CAAT instance via an NCSC 5-Layer Cross-Domain Solution (CDS):

- **Strict Allow-List Sanitization:** Deterministic serializer explicitly strips all `local_working_notes`, free-text chat transcripts, raw binary attachments, and internal draft comments — exporting strictly typed control statuses, `0–5` SbD Principle maturity integers, CycloneDX SBOM SHA-256 attestations, and SoA metadata.
- **Strict NIST OSCAL 1.1.2 Conformance:** Maps SbD Principle scores and control results into standard `assessment-results.results[].observations`, `findings`, `reviewed-controls`, and `props` (using MOD namespace `https://mod.gov.uk/ns/caat`), wrapped in a detached **JWS / Ed25519 cryptographic envelope** signed by Cloud KMS with NATO **STANAG 4774** classification label and **STANAG 4778** binding metadata.
- **Pre-Flight Quarantine Validator:** Built-in JSON Schema + allow-list validator (`mod-caat` Step D check) verifies zero forbidden fields before download/handoff to any external CDS pipeline.

---

## 10. Core API Contracts, NFRs & Phased Implementation Roadmap

### 10.1 Key REST, Streaming & Async Contracts

| Endpoint / Topic | Method / Type | Purpose & Key Guardrail |
|---|---|---|
| `/api/v1/programmes` & `/api/v1/systems` | `GET / POST / PATCH` | Multi-system & Programme CRUD, parent inheritance binding, Smart Triage tag updates (recomputes `scope_state` & `ARCH_DRIFT_STALE` flags). |
| `/api/v1/systems/{id}/controls` | `GET / PATCH` | Scoped 108-control answers with provenance enforcement (`409` if AI attempts silent overwrite of `confirmed` field) & SME delegation. |
| `/api/v1/systems/{id}/documents` | `POST / GET / DELETE` | Signed upload to CMEK Cloud Storage → emits `doc.uploaded`; returns document freshness & clause-level gap report. |
| `/api/v1/systems/{id}/submissions` | `POST / GET` | Freezes immutable `SubmissionSnapshot (vN)` → emits `submission.created` to trigger Assessor AI Bot. |
| `/api/v1/assessor/reviews/{snapshot_id}` | `GET / PATCH` | Retrieve AI-drafted Gap & Remediation Pack; edit findings & dual-party mitigations (1LA/2LA roles only). |
| `/api/v1/assessor/reviews/{snapshot_id}/dispatch` | `POST` | Human-gated 1-click dispatch: materializes linked `remediation_tasks` in Project Lead Workspace + emits `report.dispatch` + logs to KMS audit ledger. |
| `/api/v1/portfolio/dashboard` | `GET` | RLS-filtered executive payload: dual scores, 5×10 heatmap, blindspot scatter coordinates, expiry timeline, bottlenecks, and PoA&M/RBC register. |
| `/api/v1/governance/soa` & `/api/v1/governance/rbc` | `POST` | SRO sign-off for time-bound Statement of Assurance or Risk Balance Case (updates waived discrepancy state & signs audit ledger). |
| `/api/v1/systems/{id}/export/oscal` | `GET` | Compiles, validates against strict allow-list schema, and KMS-signs NIST OSCAL 1.1.2 `assessment-results` bundle. |
| `/api/v1/agents/delivery/chat` | `POST (SSE)` | Streaming **Delivery Team Co-Pilot** turn returning text + typed UI patches. |
| `/api/v1/agents/sro/chat` | `POST (SSE)` | Streaming **SRO Portfolio Advisor** turn strictly scoped to authenticated user's RLS portfolio + active filter context. |

### 10.2 Non-Functional Requirements (Production Targets)

| Dimension | Production Target | Verification Method |
|---|---|---|
| **Availability & DR** | `99.9%` monthly SLO; Regional HA Cloud SQL (`europe-west2` multi-zone), RPO `<= 5 min`, RTO `<= 30 min`. | Automated failover drills & Cloud Monitoring SLO burn alerts. |
| **Interactive Latency** | Core CRUD & Dashboard APIs `p95 <= 400ms`; Delivery Co-Pilot / SRO Chatbot first-token SSE `p95 <= 2.0s`. | Cloud Trace + synthetic load tests. |
| **Document & Pre-Audit SLA** | 50-page PDF ingestion + clause gap report `p95 <= 45s`; Assessor AI pre-audit pack `p95 <= 90s` post-submission. | Pub/Sub end-to-end latency metrics. |
| **Scale** | `2,500+` systems, `50,000+` evidence documents (`~500GB` Vault), `500` concurrent users across 5 Defence Domains. | Load testing with Locust + Cloud Run autoscaling bounds. |
| **Security & Audit** | 100% RLS compartment isolation; 100% KMS-signed audit ledger coverage; zero `SECRET` ingestion leakage. | Independent ITHC / penetration test + `agents-cli eval` adversarial red-team suite. |

### 10.3 Recommended Implementation & Verification Plan

1. **Phase 1 — Foundation & IaC (`Weeks 1–3`):** Provision GCP `europe-west2` landing zone with Terraform (`terraform fmt`, `validate`, `plan` gates): VPC-SC perimeter, Cloud KMS CMEK keys, Cloud SQL PostgreSQL + `pgvector` + RLS policies, Cloud Storage Evidence Vault, Pub/Sub topics, Secret Manager, and Defence Gateway IAP/OIDC auth.
2. **Phase 2 — Core Assurance Data Engine & Visual Shell (`Weeks 4–6`):** Implement the Unified 3-Layer schema (Programmes, Inheritance, 108 Controls + Smart Triage, 7 SbD Principles, Immutable Submission Snapshots, KMS Audit Ledger) and build the Aegis dark-first React 19 UI shell, Front Door, and Facilitator Workspace.
3. **Phase 3 — Document AI, Staleness Engine & Delivery Co-Pilot (`Weeks 7–9`):** Deploy Cloud Run Document AI + `pgvector` pipeline, Calendar + Architecture-Drift Staleness Worker, and **Agent 1 (Delivery Co-Pilot)** via `agents-cli` / Google ADK (`safety-plugins` + `rag-vector-search`), verified with `agents-cli eval`.
4. **Phase 4 — Executive Dashboards, Live Telemetry & SRO Advisor (`Weeks 10–12`):** Build the re-skinned `uk-defence-cyber` Portfolio Dashboard suite (Dual Posture Gauges, Discrepancy-Override Heatmap, Blindspot Scatter Matrix, Expiry Timeline), CySOC/Tenable/CI-CD Telemetry Worker, SoA/RBC Sign-Offs, and **Agent 2 (SRO Portfolio Advisor)**.
5. **Phase 5 — Assessor AI Workbench, 1-Click Dispatch & OSCAL Export (`Weeks 13–15`):** Build **Agent 3 (Assessor Audit & Reporting Bot)** using the Pub/Sub HITL workflow pattern, 3-Way Triangulation Review Workbench, 1-click Remediation Pack Dispatch (Workspace tasks + Email/Teams), strict NIST OSCAL 1.1.2 exporter, full `agents-cli eval` sign-off, and BigQuery Agent Analytics observability.
