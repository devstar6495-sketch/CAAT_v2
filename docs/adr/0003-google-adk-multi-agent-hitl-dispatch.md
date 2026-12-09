# ADR-0003: Serverless GCP (`europe-west2`) + Google ADK 3-Agent Suite with Human-Gated Assessor Dispatch

- **Status:** Accepted
- **Date:** 2026-12-09
- **Decision Makers:** Programme Lead / Technical Architect
- **SDD Sections Affected:** §1.3 (D4, D5, D8), §5, §6, §8

## Context
Aegis CAAT must accelerate three distinct user journeys (Delivery Team drafting & document checking, SRO portfolio risk interrogation, and Assessor gap identification & reporting) while maintaining UK sovereign data residency, preventing AI hallucinations, and preserving MOD human accountability on formal assurance decisions.

## Options Considered
1. **Fully Automated Assessor Dispatch** (AI emails gap reports to Project Leads without human review).
2. **Advisory Export-Only AI** (manual copy/paste reporting with no workspace task integration).
3. **Serverless GCP + Google ADK Multi-Agent Suite with Two-Stage Loop & Human-Gated 1-Click Dispatch.**

## Decision
Adopt **Option 3**:
- Run containerized FastAPI + Google ADK agents on **Cloud Run** in `europe-west2` (London) backed by **Vertex AI** (Zero Data Retention, CMEK Cloud Storage, Cloud SQL PostgreSQL + `pgvector`, Document AI, Pub/Sub, least-privilege IAM).
- Implement three specialized ADK agents wrapped in a runner-wide `BasePlugin` safety guardrail (`safety-plugins` pattern):
  1. **Delivery Team Co-Pilot:** Real-time pre-check, clause-level document gap/staleness feedback, and provenance-guarded drafting (`empty → auto-drafted → confirmed`).
  2. **SRO Portfolio Advisor:** Strictly read-only, ABAC-scoped portfolio Q&A and deterministic what-if mitigation simulation.
  3. **Assessor Audit & Reporting Bot:** Automatically pre-audits frozen Submission Snapshots (3-way triangulation across attestations, evidence docs, and live CySOC/Tenable telemetry), then pauses at a human-in-the-loop gate for **1-Click Assessor Dispatch** pushing structured remediation tasks into Project Leads' workspaces and notifying via Email/Teams.

## Consequences
- **Positive:** Combines instant self-service iteration with 100% accountable human-approved Assessor reporting and KMS-signed audit trails; serverless Cloud Run scales cleanly with zero Kubernetes ops overhead.
- **Negative / Trade-offs:** Requires maintaining an `agents-cli eval` golden suite to gate prompt/model upgrades on citation faithfulness and ABAC isolation.
