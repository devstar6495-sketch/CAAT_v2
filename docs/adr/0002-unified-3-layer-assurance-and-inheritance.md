# ADR-0002: Unified 3-Layer Assurance Data Model, Programme Inheritance & Full Continuous SbD Lifecycle

- **Status:** Accepted
- **Date:** 2026-12-09
- **Decision Makers:** Programme Lead / Technical Architect
- **SDD Sections Affected:** §1.3 (D3, D9), §2.2, §4

## Context
The three reference prototypes modeled assurance inconsistently (`aegis`: 12 fields + 6 checkpoints; `mod-caat`: 7 JSP 440 SbD principles with hand-set sliders; `uk-defence-cyber`: 108 controls across 10 domains with Smart Triage). Users registering multiple systems had to re-answer shared platform controls, submission edits were not frozen for assessors, and accreditors could neither be blocked from editing owner answers nor cleanly waive a telemetry contradiction via a Risk Balance Case.

## Options Considered
1. **Light SbD Principles & Checkpoints Only** (skipping granular controls).
2. **Flat 108-Control Matrix Only** (reporting SbD principles separately).
3. **Unified 3-Layer Model + Programme/Platform Inheritance + Continuous Versioned Lifecycle.**

## Decision
Adopt **Option 3**:
- **Layer 1:** Conversational Front-Door & Branch Framing + Parent Programme/Platform Inheritance + 6-tag Architectural Smart Triage (`INHERITED_VERIFIED`, `INHERITED_STALE`, `AUTO_NOT_APPLICABLE`).
- **Layer 2:** 108 granular weighted controls (10 domains) + required document artefact checklist + SME delegation.
- **Layer 3:** Deterministic mathematical rollup into the **7 UK MOD JSP 440 Leaflet 5C SbD Principles (`0.0–5.0`)**, dual scoring (**Self-Attested %** vs. **Assessor-Verified Effective %**), unified Blindspot criteria (`>=75%` claimed AND `[>=4 Critical CVEs OR >=2 Unresolved Discrepancies]`), immutable versioned Submission Snapshots, strict Separation of Duties, and time-bound SRO Statements of Assurance (SoA) & Risk Balance Cases (RBC) capable of transitioning waived telemetry alerts to `WAIVED_BY_RBC`.

## Consequences
- **Positive:** Eliminates duplicate work for multi-system teams; removes "green watermelon" score inflation; enforces clean audit trails and separation of duties.
- **Negative / Trade-offs:** Higher initial relational schema complexity compared to a single JSON-blob prototype.
