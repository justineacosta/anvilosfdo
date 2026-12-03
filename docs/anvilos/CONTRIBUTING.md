# Contributing to Anvilos

1. Read `docs/ARCHITECTURE.md`, `docs/SECURITY-MODEL.md`, and the relevant skill/agent authoring instructions.
2. Open a focused issue or document the intended outcome and compatibility impact.
3. Keep changes modular and preserve backwards-compatible IDs unless a versioned migration is provided.
4. Add tests for scripts, schemas, manifests, and workflow state behavior.
5. Run `npm run validate`, `npm test`, Python tests, and native `claude plugin validate` where available.
6. Update documentation and changelog.
7. Never include secrets, personal data, production exports, or credentials in fixtures.

## Authoring guidance
- Use progressive disclosure: concise main skill, supporting references for detail.
- Skills need clear activation conditions, method, outputs, and safety boundaries.
- Agents must declare a bounded mission and minimum tool set.
- Workflows need phase contracts, checkpoints, approval gates, failure behavior, and fallback playbooks.
- Scripts must be deterministic where practical, cross-platform, safe by default, and tested.
