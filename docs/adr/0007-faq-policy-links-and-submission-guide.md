# ADR-0007: FAQ Assurance Policy Links, Required Document Guidance & Step-by-Step Submission Guide (SDD v1.5.0)

- **Status:** Accepted
- **Date:** 2026-12-09
- **Decision Makers:** Programme Lead / Technical Architect
- **SDD Sections Affected:** §7.2 (View 1 — Front Door Guidance & FAQ Reference View)

## Context
Delivery teams preparing a UK MOD Secure by Design (JSP 440 Leaflet 5C) submission frequently need direct links to governing policies (`GOV.UK Secure by Design`, `Def Stan 05-138 Issue 4`, `Cyber Security Model`, `Government Security Classifications Policy`, `NCSC CAF`, `NCSC CHECK / ITHC`, `ICO DPIA`, `RA 5890`, `NIST OSCAL 1.1.2`), clarity on which mandatory documents must be uploaded (and their freshness criteria), and a clear, step-by-step walkthrough of how to complete and submit an assurance dossier in Aegis CAAT.

## Options Considered
1. **Static Unlinked Policy Names in FAQ Prose Only:** Forces Delivery Leads to search GOV.UK and NCSC manually for current guidance and document standards.
2. **Verified External Policy Catalog + Grounded MODNET Clause Excerpts + Required Submission Documents Matrix + 5-Step Submission Walkthrough inside the FAQ:** Gives teams live, verified `200 OK` links to public GOV.UK / NCSC / ICO / NIST publications, displays the active internal MODNET clause excerpts loaded in Aegis CAAT (`JSP 440 Leaflet 5C`, `JSP 604`), embeds contextual policy links directly inside FAQ answers, and provides an official GOV.UK step-by-step submission guide.

## Decision
Adopt **Option 2** in **SDD v1.5.0**:
- Extend `frontend/src/data/guidance.ts` with:
  1. **13 live-verified external policy & technical reference links** across `Secure by Design & MOD Policy`, `Supply Chain & Supplier Assurance`, `Testing, Cloud & Data Protection`, and `Cross-Domain & Standards` (every public URL verified HTTP `200 OK`).
  2. **Required Assurance Submission Documents checklist** mapping each core artefact (`HLD/LLD`, `ITHC`, `DPIA`, `DR Plan`, `SBOM`, `Safety Case`, `RBC`, `SoA`) to required content, Dual Staleness rules, and governing links.
  3. **5-Step "How to fill in and submit an assurance package" walkthrough** integrated directly into the `#faq` section (`#how-to-submit` and `#policies-and-documents` sub-anchors) alongside new submission-focused FAQ accordion entries and per-FAQ policy links.
- Pass `bootstrap.policy_excerpts` into `GuidanceView.tsx` so internal MODNET / DefNet binding clauses (`JSP 440 L5C`, `JSP 604`, `NCSC CAF`, `DefStan 05-138`) are surfaced right alongside the public policy links.
- Update the bottom Front Door FAQ card description and Contents jump menu so users see policy references and the submission guide immediately.

## Consequences
- **Positive:** Delivery Teams and SROs can jump from any FAQ answer straight to official UK Government / NCSC policy guidance or the exact Aegis CAAT workflow step needed to pass 1LA / 2LA review first time.
- **Negative / Trade-offs:** External GOV.UK / NCSC links should be periodically checked during release testing to ensure upstream government pages have not moved.
