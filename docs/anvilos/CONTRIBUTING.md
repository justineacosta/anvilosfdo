# Contributing to Anvilos

1. Read [ARCHITECTURE.md](ARCHITECTURE.md), [SECURITY-MODEL.md](SECURITY-MODEL.md) and the relevant skill, agent or workflow authoring instructions.
2. Open a focused issue or describe the intended outcome and compatibility impact.
3. Keep changes modular. Preserve backwards-compatible IDs unless you provide a versioned migration.
4. Add tests for scripts, schemas, manifests and workflow state behaviour.
5. Run `npm run validate`, `npm test` (Node and Python) and `npm run evals`. Also run native `claude plugin validate plugins/<name>` where the Claude CLI is available. CI ([.github/workflows/ci.yml](../../.github/workflows/ci.yml)) runs all of these on Linux with Node 20 and 24 for every pull request (Windows is covered by local runs); GitHub branch protection on `main` requires a pull request and the three CI checks to pass before merging.
6. **Update the documentation in the same branch.** Follow the change → documents matrix in [DOCS-MAINTENANCE.md](DOCS-MAINTENANCE.md), which covers:
   - the front-page docs;
   - the usage guide and its web page;
   - the release records;
   - the reference docs.

   Regenerate generated sections with `npm run docs:catalog`, the `registry audit` command and `npm run docs:page`. List what you updated, checked or skipped in the pull request checklist.
7. Never include secrets, personal data, production exports or credentials in fixtures.

## Releasing

Releases are cut by the owner. The steps (release PR with the version bump, merge, annotated `vX.Y.Z` tag on the merge commit, GitHub release whose notes come from the CHANGELOG section, web-page republish) are in [DOCS-MAINTENANCE.md › Releasing](DOCS-MAINTENANCE.md#releasing). Contributors don't tag or bump versions in feature PRs; add your entry under the next version in the CHANGELOG instead.

## Authoring guidance
- Use progressive disclosure: a concise main skill, with supporting references for detail.
- Skills need clear activation conditions, method, outputs and safety boundaries.
- Agents must declare a bounded mission and the minimum tool set.
- Workflows need phase contracts, checkpoints, approval gates, failure behaviour and fallback playbooks.
- Scripts must be deterministic where practical, cross-platform, safe by default and tested.
