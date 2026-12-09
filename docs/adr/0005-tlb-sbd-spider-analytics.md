# ADR-0005: Hierarchical TLB vs. Secure by Design (SbD) Spider Diagram Analytics (SDD v1.2.0)

- **Status:** Accepted
- **Date:** 2026-12-09
- **Decision Makers:** Programme Lead / Technical Architect
- **SDD Sections Affected:** §4.4, §6.2, §7.2 (View 3 — Executive Portfolio Dashboard)

## Context
Senior Responsible Owners (SROs) and UK MOD Front Line Command / Top Level Budget (TLB) leaders need an immediate visual comparison showing how each TLB — **Army Command**, **Navy Command**, **Air Command**, **UK Strategic Command**, and **DE&S / Defence Digital** — performs across all **7 UK MOD JSP 440 Leaflet 5C Secure by Design (SbD) Principles (`SbD-P1`–`SbD-P7`)**, plus the ability to drill straight down from the Defence-wide picture into their specific TLB area and down to individual project/capability spider diagrams.

## Options Considered
1. **Flat Tabular SbD Scores Only** inside individual system workspaces (no cross-TLB comparison).
2. **Interactive 3-Level Hierarchical TLB × SbD Spider (Radar) Diagram** embedded directly on the Executive Portfolio Dashboard, strictly ABAC-scoped and backed by deterministic server-side TLB rollups.

## Decision
Adopt **Option 2** in **SDD v1.2.0**:
- Add first-class UK MOD **Top Level Budget (`tlb_code`, `tlb_name`)** attribution to `systems` (`ARMY_CMD`, `NAVY_CMD`, `AIR_CMD`, `STRATCOM`, `DES_DD`) and add TLB filtering to `/api/v1/portfolio/dashboard`.
- Compute deterministic per-TLB and Defence-wide 7-axis `SbD-P1`–`SbD-P7` maturity rollups (`0.0–5.0`, target threshold `4.0/5.0`, discrepancy flags) server-side in `scoring.py` and expose them to both the Executive Dashboard and **Agent 2 (`sro_advisor_agent`)**.
- Render a GOV.UK-styled interactive **3-Level Drill-Down Spider Diagram** on the Executive Portfolio page:
  1. **Level 1 — Whole-Defence Overall Picture (`All TLBs`):** Plots the Target SbD `4.0` threshold, Defence Overall Mean, and toggleable overlays for every authorised TLB with clickable TLB cards.
  2. **Level 2 — TLB / Command Area View:** Compares the selected TLB's mean against Target `4.0` while overlaying each individual project/capability in that TLB, paired with clickable mini-spider cards per project.
  3. **Level 3 — Individual Project Spider Diagram:** Plots the selected capability's 7-principle Verified SbD profile against both its parent TLB average and Target `4.0`, highlighting discrepancy vertices (`#d4351c`) alongside a 7-principle breakdown panel and 1-click drill-in to SRO AI, Workspace, or SoA/RBC Sign-Off.

## Consequences
- **Positive:** Gives Defence leadership and SROs instant visual parity across TLBs and individual capabilities against JSP 440 SbD principles; integrates directly with ABAC scoping and the SRO AI Chatbot.
- **Negative / Trade-offs:** Adds a `tlb_code` / `tlb_name` attribute to the capability registration model (defaulted automatically from branch/programme so zero extra user friction).
