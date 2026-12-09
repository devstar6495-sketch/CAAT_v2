# ADR-0004: Adopt Official GOV.UK Design System Visual Language (SDD v1.1.0)

- **Status:** Accepted
- **Date:** 2026-12-09
- **Decision Makers:** Programme Lead / Technical Architect
- **SDD Sections Affected:** §1.3 (D6), §2.1, §7.1, §7.2

## Context
SDD `v1.0.0` initially inherited the dark-first slate aesthetic (`#020617` / `#0f172a`) from `aegis-assurance-facilitator`. While high-contrast, UK Ministry of Defence and Civil Service users (Delivery Leads, SROs, and 1LA/2LA Assessors) expect internal UK Government digital services to comply with the **GOV.UK Service Standard** and **GOV.UK Design System** (`design-system.service.gov.uk`) for familiarity, WCAG 2.2 AA legibility, zero learning curve, and print/accessibility consistency.

## Options Considered
1. **Retain Aegis Dark-First Slate Theme** with an optional light mode toggle.
2. **Adopt Official GOV.UK Design System Visual Tokens & Components** (`#0b0c0c` Crown header with `#1d70b8` blue rule, `#ffffff` canvas, `#f3f2f1` secondary panels, `#00703c` green primary CTAs with bottom shadow, `#ffdd00` yellow focus states, square `0px` geometry, official GOV.UK semantic tag tokens, and Crown Copyright footer) while retaining Aegis's layout structure, branch photography/SVG insignias, and `uk-defence-cyber`'s executive dashboard suite.

## Decision
Adopt **Option 2** in **SDD v1.1.0**:
- Replace the dark-first slate visual theme with the canonical **GOV.UK Design System** light-first theme across every view, dashboard, modal, and AI drawer.
- Implement authentic GOV.UK UI patterns: Black Crown Header (`#0b0c0c`) with `10px` `#1d70b8` GOV.UK Blue bottom stripe, GOV.UK Phase Banner (`BETA` + `OFFICIAL-SENSITIVE // UK EYES ONLY` handling statement), `#f3f2f1` Service Navigation bar with `4px` `#1d70b8` active underlines, `#00703c` primary CTA buttons (`box-shadow: 0 2px 0 #002d18`), `#ffdd00` accessible yellow keyboard focus rings, crisp `2px solid #0b0c0c` form inputs, official GOV.UK tag tints, `10px` left-border notification/inset banners, and a Crown Copyright footer.
- Preserve all structural & functional innovations from `v1.0.0` (Aegis 6-column UK Defence branch photography bento + split Co-Pilot workspace, `uk-defence-cyber` Dual Posture Gauges, Discrepancy-Override 5×10 Heatmap, 4-Quadrant Blindspot Scatter Matrix, Expiry Timeline, and `mod-caat` SoA/RBC/OSCAL governance).

## Consequences
- **Positive:** Instant familiarity for UK MOD / Civil Service personnel; full alignment with GOV.UK Service Standard & WCAG 2.2 AA contrast (`#0b0c0c` on `#ffffff` achieves 19.6:1 contrast); print-friendly dashboards for SRO boards.
- **Negative / Trade-offs:** Drops dark-mode default in favor of consistent GOV.UK light-first rendering across all screens.
