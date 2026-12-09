# ADR-0006: Front Door Guidance Links, Defence Cyber Glossary & FAQ Sections (SDD v1.4.0)

- **Status:** Accepted
- **Date:** 2026-12-09
- **Decision Makers:** Programme Lead / Technical Architect
- **SDD Sections Affected:** §7.2 (View 1 — Front Door & Multi-System Programme Hub)

## Context
Delivery teams, Subject Matter Experts (SMEs), and Senior Responsible Owners (SROs) new to UK MOD **JSP 440 Leaflet 5C (Secure by Design)** or to **Aegis CAAT** encounter domain-specific terminology (`TLB`, `SbD`, `SoA`, `RBC`, `PoA&M`, `1LA/2LA`, `CySOC`, `ABAC`, `OSCAL 1.1.2`, `Dual Staleness`, `Blindspot`) and recurring procedural questions during system registration. Providing immediate, jargon-free reference links at the bottom of the Front Door page reduces onboarding friction while preserving the clean GOV.UK Front Door layout.

## Options Considered
1. **Inline Static Text Dump at Bottom of Front Door:** Lengthens the Front Door page substantially and obscures core capability registration actions.
2. **External SharePoint / MODNET Links Only:** Breaks offline/prototype self-containment and fails for users without external intranet access.
3. **GOV.UK Guidance Link Block at Bottom of Front Door → Dedicated Searchable Glossary & Accordion FAQ Sections (`#glossary` / `#faq`):** Keeps the Front Door uncluttered while giving one-click deep links straight into a searchable A–Z Defence Cyber Assurance Glossary and an interactive GOV.UK Accordion FAQ reference view (with `‹ Back to Front door` navigation and footer shortcuts).

## Decision
Adopt **Option 3** in **SDD v1.4.0** (version incremented directly from `v1.2.0` to `v1.4.0` per programme release numbering):
- Add a GOV.UK-styled **Guidance, glossary and frequently asked questions** link panel at the bottom of the **Front Door** page (`FrontDoorView.tsx`) containing direct, accessible links to the **Glossary** (`#glossary`) and **FAQ** (`#faq`) sections.
- Implement a dedicated **GOV.UK Reference & Guidance View** (`GuidanceView.tsx` + `src/data/guidance.ts`) containing:
  1. Official GOV.UK `‹ Back to Front door` link and **Contents** jump bar.
  2. **Glossary of Defence Cyber Assurance Terms (`#glossary`):** 24 canonical UK MOD / JSP 440 / Aegis CAAT terms with live keyword search, category filters, and A–Z index.
  3. **Frequently Asked Questions (`#faq`):** 12 newcomer- and SRO-focused Q&As built with the official GOV.UK Accordion pattern (`Show all sections` / `Hide all sections` + per-item disclosure).
- Mirror subtle `Glossary` and `FAQ` shortcuts in the GOV.UK Crown Copyright footer (`GovUkFooter.tsx`) so reference guidance remains reachable across views.

## Consequences
- **Positive:** Immediate self-service clarity on UK MOD Secure by Design terminology and Aegis CAAT workflows directly from the bottom of the Front Door page without cluttering capability registration cards.
- **Negative / Trade-offs:** Adds static reference content (`src/data/guidance.ts`) that should be kept aligned with policy updates when JSP 440 / JSP 604 guidance evolves.
