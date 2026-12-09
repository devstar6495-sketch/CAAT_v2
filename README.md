# Aegis CAAT — UK Defence Continuous Cyber Assurance & Risk Platform

Production-aligned reference implementation of the approved [System Design Document](docs/SYSTEM_DESIGN.md), uniting the best elements from `aegis-assurance-facilitator`, `mod-caat-cross-domain-assurance-prototype`, and `uk-defence-cyber-assurance-&-risk-hub` on Google Cloud Platform (`europe-west2`).

## Key Capabilities

- **Dark-First Defence Visual System (Aegis):** High-contrast slate surfaces with Light/Dark toggle, `Plus Jakarta Sans` + `DM Sans` + `IBM Plex Mono tabular-nums`, 5 UK Defence Branch photography cards & geometric SVG insignias, persistent `OFFICIAL-SENSITIVE` handling banner, and viewport-locked split workspaces.
- **Unified 3-Layer Assurance Data Engine (MOD-CAAT + UK-Defence-Cyber):** Multi-system **Programme/Platform Inheritance** + 6-tag **Smart Triage** auto-scoping 108 authentic UK MOD controls (10 domains) that roll up deterministically into the **7 UK MOD JSP 440 Leaflet 5C SbD Principles (`0–5` maturity)** and time-bound **Statements of Assurance (SoA)** & **Risk Balance Cases (RBC)**.
- **Multimodal Document Intelligence & Dual Staleness Engine:** Ingests PDFs, Markdown/text, and CycloneDX 1.6 SBOMs, evaluates clause-level control gaps with page citations, and detects both **Calendar Expiry** and **Architecture-Drift Staleness** (`ARCH_DRIFT_STALE`).
- **Three Google ADK Agents on Vertex AI (`europe-west2`):**
  1. **Delivery Team Co-Pilot (`delivery_copilot_agent`):** Conversational guidance, provenance-protected auto-drafts (`empty → auto-drafted → confirmed`), pre-submission gap check, and guided addendum drafting.
  2. **SRO Portfolio Advisor (`sro_advisor_agent`):** Strictly read-only, ABAC-scoped executive chatbot interrogating portfolio blindspots, document staleness, CVE risk severity, and deterministic what-if mitigation simulations.
  3. **Assessor Audit & Reporting Bot (`assessor_audit_agent`):** Automated 3-way triangulation (Attestations × Uploaded Docs × Live CySOC/Tenable Telemetry) on immutable Submission Snapshots, paused at a human-in-the-loop gate for **1-Click Dispatch** of structured remediation tasks directly into Project Leads' workspaces.
- **Executive Portfolio Dashboards (UK-Defence-Cyber upgraded):** Dual Radial Posture Gauges (**Assessor-Verified Effective %** vs. **Self-Attested %**), 5-Domain Readiness Strip, 5×10 **Discrepancy-Override Heatmap** with multi-system picker, 4-Quadrant **Blindspot Scatter Matrix** + Telemetry Dossier, 90-day **SoA/RBC/Document Expiry Timeline**, 6-month Velocity Trend, and immutable **SHA-256 + Ed25519 Audit Ledger**.
- **Strict NIST OSCAL 1.1.2 Cross-Domain Export Hook:** Allow-list serializer stripping all 1LA local working notes + pre-flight CDS Quarantine Validator.

## Local Quickstart

### 1. Build the React 19 Frontend
```bash
cd frontend
npm install
npm run build
```

### 2. Run the Unified FastAPI + Google ADK Server (serves API + SPA on port 8080)
```bash
cd backend
uv sync --all-groups
uv run uvicorn app.main:app --host 0.0.0.0 --port 8080
```
Open `http://localhost:8080` in your browser. Vertex AI uses your GCE workstation's attached Google Cloud service account automatically (no API keys required).

### 3. Run Verification Tests
```bash
cd backend
uv run pytest -v
```

### 4. Validate GCP Sovereign Terraform IaC (`europe-west2`)
```bash
cd infra/terraform
terraform fmt -check
terraform init -backend=false
terraform validate
```
