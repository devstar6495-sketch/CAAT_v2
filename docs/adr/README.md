# Architecture Decision Records (ADRs)

This directory captures immutable records of significant architectural decisions for **Aegis CAAT**. While [SYSTEM_DESIGN.md](../SYSTEM_DESIGN.md) describes the current target architecture, ADRs preserve *why* each decision was made and what trade-offs were accepted.

## Index

| ID | Title | Status | Date |
|---|---|---|---|
| [ADR-0001](0001-official-sensitive-single-tier-with-oscal-hook.md) | Single-Tier OFFICIAL-SENSITIVE Platform with NIST OSCAL 1.1.2 Export Hook & Internal-Only Integrations | Accepted | 2026-12-09 |
| [ADR-0002](0002-unified-3-layer-assurance-and-inheritance.md) | Unified 3-Layer Assurance Data Model, Programme Inheritance & Full Continuous SbD Lifecycle | Accepted | 2026-12-09 |
| [ADR-0003](0003-google-adk-multi-agent-hitl-dispatch.md) | Serverless GCP (`europe-west2`) + Google ADK 3-Agent Suite with Human-Gated Assessor Dispatch | Accepted | 2026-12-09 |
| [ADR-0004](0004-govuk-design-system-ui.md) | Adopt Official GOV.UK Design System Visual Language (SDD v1.1.0) | Accepted | 2026-12-09 |
| [ADR-0005](0005-tlb-sbd-spider-analytics.md) | Hierarchical TLB vs. Secure by Design (SbD) Spider Diagram Analytics (SDD v1.2.0) | Accepted | 2026-12-09 |
| [ADR-0006](0006-frontdoor-glossary-and-faq.md) | Front Door Guidance Links, Defence Cyber Glossary & FAQ Sections (SDD v1.4.0) | Accepted | 2026-12-09 |
| [ADR-0007](0007-faq-policy-links-and-submission-guide.md) | FAQ Assurance Policy Links, Required Document Guidance & Step-by-Step Submission Guide (SDD v1.5.0) | Accepted | 2026-12-09 |

## Adding a New ADR

Copy [0000-adr-template.md](0000-adr-template.md) to the next sequential number (`0004-...md`), submit via Pull Request, and update this index table. Never delete accepted ADRs — mark superseded decisions `Superseded by ADR-000N`.
