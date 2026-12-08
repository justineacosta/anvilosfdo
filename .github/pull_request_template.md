## Summary

<!-- What changed and why. -->

## Verification

- [ ] `npm run validate`
- [ ] `npm test` (Node and Python)
- [ ] `npm run evals`
- [ ] `claude plugin validate plugins/<name>` for changed plugins (or: Claude CLI not available)

## Documentation (see docs/anvilos/DOCS-MAINTENANCE.md)

Tick every group you updated or checked against the change → documents matrix:

- [ ] Front page: `README.md`, `ANVILOS.md`, plugin READMEs
- [ ] Usage guide: `docs/anvilos/USAGE-GUIDE.md`, catalog regenerated (`npm run docs:catalog`), web page rebuilt (`npm run docs:page`) and republished to the same link
- [ ] Release records: `CHANGELOG.md`, `VALIDATION-REPORT.md`, version fields (bumps only)
- [ ] Reference: CLI references, `CAPABILITY-AUDIT.md` (regenerated), `COMPONENT-INVENTORY.json`, `AGENT-REGISTRY.md`, `WORKFLOW-CATALOG.md`, `ORCHESTRATOR.md`, `SECURITY-MODEL.md`, installation docs

**Updated:**
**Checked, no change needed:**
**Skipped (and why):**
