# ADR-0001: Single-Tier OFFICIAL-SENSITIVE Platform with NIST OSCAL 1.1.2 Export Hook & Internal-Only Integrations

- **Status:** Accepted
- **Date:** 2026-12-09
- **Decision Makers:** Programme Lead / Technical Architect
- **SDD Sections Affected:** §1.3 (D2, D7), §3.2, §8.2, §9

## Context
Reference prototype `mod-caat` modeled a dual-tier federated architecture across both `OFFICIAL` and an air-gapped `SECRET` enclave plus an internet-facing external contractor gateway (ISN 2025/02). Deploying and accrediting two duplicated enclaves plus an external supplier portal dramatically increases Day-1 GCP complexity and attack surface.

## Options Considered
1. **Dual-Tier OFFICIAL + SECRET Enclaves from Day 1** with an external supplier intake gateway.
2. **Single-Tier OFFICIAL / OFFICIAL-SENSITIVE Platform with ABAC Compartments + OSCAL 1.1.2 Export Hook** and internal MOD-only integrations.

## Decision
Adopt **Option 2**: deploy Aegis CAAT as a sovereign `europe-west2` GCP platform at `OFFICIAL / OFFICIAL-SENSITIVE` enforced via PostgreSQL Row-Level Security (RLS) ABAC compartment tags (`UK-OFFICIAL`, `UK-EYES-ONLY`, `LOCSEN-*`), internal MOD integrations only (Defence Gateway SSO, CySOC/Tenable/CI-CD telemetry, Email/Teams notifications), and a strict allow-list **NIST OSCAL 1.1.2** exporter with Ed25519 + STANAG 4774/4778 envelopes ready for future Low-to-High CDS promotion to `SECRET`. Internal MOD delivery teams upload supplier SBOMs and artefacts directly (no contractor login).

## Consequences
- **Positive:** Eliminates external contractor attack surface; accelerates accreditation and cloud delivery on GCP `europe-west2`; preserves strict cross-domain hygiene (`local_working_note` stripping + quarantine validation).
- **Negative / Trade-offs:** `SECRET`-only delta controls remain outside this deployment until a downstream High-Side enclave consumes the OSCAL export.
- **Follow-up:** Enforce classification hygiene guardrails (`AegisSafetyPlugin`) blocking any accidental `SECRET` / `TOP SECRET` text entry.
