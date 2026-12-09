# Docs-as-Code Workflow — Updating the Aegis CAAT SDD

`docs/SYSTEM_DESIGN.md` is the **single source of truth** for the Aegis CAAT architecture and is version-controlled alongside the codebase and Terraform IaC.

## Making a Change to the SDD

1. **Create a dedicated branch from `main`:**
   ```bash
   git checkout main
   git checkout -b docs/sdd-v1.1-<short-topic>
   ```
2. **Edit `docs/SYSTEM_DESIGN.md`** and update the **Version** and **Revision History** table at the top using Semantic Versioning:
   - **Major (`v2.0.0`):** Breaking security boundary, classification tier, or core platform change.
   - **Minor (`v1.1.0`):** New capability, integration, agent tool, or schema addition.
   - **Patch (`v1.0.1`):** Clarifications, wording fixes, or parameter/TTL adjustments.
3. **Add an ADR for significant architectural decisions:**
   - Copy `docs/adr/0000-adr-template.md` to `docs/adr/000N-<decision-slug>.md`, record the context/options/consequences, and link it in `docs/adr/README.md` and the SDD Revision History.
   - If an older decision is replaced, mark the old ADR `Superseded by ADR-000N` rather than deleting it.
4. **Commit & Open a Pull Request:**
   ```bash
   git add docs/
   git commit -m "docs(sdd): v1.1.0 - <concise summary of change>"
   ```
   Review diffs with the SRO, 1LA/2LA Assessor, and Technical Architect on the PR.
5. **Tag the Approved Baseline on `main`:**
   ```bash
   git checkout main
   git tag -a sdd-v1.1.0 -m "Approved SDD v1.1.0: <summary>"
   ```
6. **Compare Any Two Approved Baselines:**
   ```bash
   git diff sdd-v1.0.0..sdd-v1.1.0 -- docs/SYSTEM_DESIGN.md
   ```
