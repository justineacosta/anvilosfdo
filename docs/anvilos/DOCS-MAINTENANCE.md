# Documentation maintenance

When you change this repository, you update the documentation in the same branch, before you open the pull request. "Done" includes the docs. This applies to every contributor, human or Claude Code. The rule lives in [ANVILOS-CLAUDE-ADDENDUM.md](../../ANVILOS-CLAUDE-ADDENDUM.md); this page says exactly what to update.

## How to use this page

1. Find every row in the matrix below that matches your change. One change often matches several rows.
2. Update each listed document, or confirm it is still accurate.
3. Run the regeneration commands and the checks under [Finish](#finish).
4. In the pull request, and in Claude's final message, list:
   - the documents you updated;
   - the ones you checked and left alone;
   - any you deliberately skipped, and why.

Tests catch some drift automatically: version numbers, counts, links, the catalog and the component inventory. Wording, examples and explanations have no such check, so this page is the safety net.

## The documentation set

| Group | Documents |
|---|---|
| Front page | [README.md](../../README.md), [ANVILOS.md](../../ANVILOS.md), each `plugins/<plugin>/README.md` |
| Usage guide | [USAGE-GUIDE.md](USAGE-GUIDE.md) and its web page on claude.ai, built by `npm run docs:page` |
| Release records | [CHANGELOG.md](CHANGELOG.md), [VALIDATION-REPORT.md](VALIDATION-REPORT.md), the version in every `plugin.json`, `.claude-plugin/marketplace.json`, `package.json` and `ANVILOS-PACKAGE-REFERENCE.json` |
| Reference | [CLI.md](CLI.md), the canonical engine reference [references/cli.md](../../plugins/anvilos-core/skills/delivery-orchestrator/references/cli.md), [references/lifecycle.md](../../plugins/anvilos-core/skills/delivery-orchestrator/references/lifecycle.md), [CAPABILITY-AUDIT.md](CAPABILITY-AUDIT.md) (generated), [COMPONENT-INVENTORY.json](COMPONENT-INVENTORY.json), [AGENT-REGISTRY.md](AGENT-REGISTRY.md), [WORKFLOW-CATALOG.md](WORKFLOW-CATALOG.md), [ORCHESTRATOR.md](ORCHESTRATOR.md), [SECURITY-MODEL.md](SECURITY-MODEL.md), [INSTALLATION.md](INSTALLATION.md), [INSTALLATION-WINDOWS.md](INSTALLATION-WINDOWS.md), [COMPATIBILITY.md](COMPATIBILITY.md) |

## Change → documents matrix

| When you… | Update |
|---|---|
| **Make any change** | <ul><li>CHANGELOG entry under the next version, or "docs only" in the PR.</li><li>VALIDATION-REPORT if test, eval or validation counts changed.</li></ul> |
| **Add, remove or rename a skill** | <ul><li>Run `npm run docs:catalog` (USAGE-GUIDE appendix).</li><li>USAGE-GUIDE §8 for the plugin.</li><li>Regenerate CAPABILITY-AUDIT.</li><li>COMPONENT-INVENTORY `skills`.</li><li>Skill counts in README and ANVILOS.md.</li><li>The plugin README.</li></ul> |
| **Add, remove or rename an agent, or change its model, tools or contract** | <ul><li>Everything in the skill row, applied to agents.</li><li>AGENT-REGISTRY.md.</li><li>`engine/data/routing.json` if the orchestrator routes to it.</li><li>The ★ count ("16 with full orchestrator contracts") in README and ANVILOS.md.</li></ul> |
| **Add, remove or change a slash command** | <ul><li>USAGE-GUIDE §6, with an example.</li><li>The plugin README.</li><li>COMPONENT-INVENTORY `commands`.</li><li>Command counts in README and ANVILOS.md.</li></ul> |
| **Add, remove or change a native workflow** | <ul><li>USAGE-GUIDE §7.</li><li>WORKFLOW-CATALOG.md.</li><li>COMPONENT-INVENTORY `workflows`.</li><li>Workflow counts in README and ANVILOS.md.</li></ul> |
| **Add or change an engine command, flag, input shape or exit code** | <ul><li>references/cli.md, the canonical reference.</li><li>The CLI.md summary.</li><li>USAGE-GUIDE §3, §5 and §6 wherever the behaviour shows.</li><li>The delivery-orchestrator SKILL.md if the operating loop changes.</li></ul> |
| **Add or remove an engine module or data file** | COMPONENT-INVENTORY `engine.modules` (count of `engine/lib/*.mjs`) and `engine.data` |
| **Change delivery paths, phases, gates or quality gates** (`engine/data/*.json`) | <ul><li>references/lifecycle.md.</li><li>WORKFLOW-CATALOG.md.</li><li>ORCHESTRATOR.md.</li><li>USAGE-GUIDE §3 and §5.</li></ul> |
| **Change hooks, the guard, sensitive operations, redaction, secrets handling or approvals** | <ul><li>SECURITY-MODEL.md.</li><li>ORCHESTRATOR.md known limitations.</li><li>USAGE-GUIDE §3, §10 and §11.</li><li>The README safety model.</li><li>COMPONENT-INVENTORY `hooks`.</li></ul> |
| **Change a schema** (`schemas/*.json`, `delivery.json` shape) | <ul><li>references/cli.md input shapes.</li><li>USAGE-GUIDE §2.4 for config.</li><li>ORCHESTRATOR.md.</li><li>A CHANGELOG entry with a migration note.</li></ul> |
| **Change installation, prerequisites or supported platforms** | <ul><li>README quick start.</li><li>USAGE-GUIDE §2.</li><li>INSTALLATION.md.</li><li>INSTALLATION-WINDOWS.md.</li><li>COMPATIBILITY.md.</li></ul> |
| **Change engine behaviour shown in the walkthrough** | <ul><li>Re-run USAGE-GUIDE §5 for real.</li><li>Paste the new output.</li><li>Update its "**was actually run** on YYYY-MM-DD" date.</li><li>Update the excerpt in README "A delivery in 60 seconds" if it changed.</li></ul> |
| **Bump the version** | <ul><li>All 7 `plugin.json` files, `marketplace.json`, `package.json` and `ANVILOS-PACKAGE-REFERENCE.json`.</li><li>The README version badge and the ANVILOS.md inventory heading.</li><li>"Version x.y.z" in USAGE-GUIDE.</li><li>The version assertion in `anvilos-tests/docs.test.mjs`.</li><li>The CHANGELOG heading.</li><li>VALIDATION-REPORT.</li></ul> |
| **Change USAGE-GUIDE.md in any way** | Rebuild and republish the web page (below) |

## Regeneration commands

```bash
npm run docs:catalog                                  # USAGE-GUIDE appendix from the capability registry
node plugins/anvilos-core/engine/cli.mjs registry audit --out docs/anvilos/CAPABILITY-AUDIT.md
npm run docs:page                                     # build/usage-page/index.html (git-ignored)
```

## Republishing the web page

The usage guide is also published as a claude.ai artifact, at https://claude.ai/artifact/TzbxpFbFyRs3cZDxGQuVFZ (slug `da988bdd-593a-428a-b0c9-22635c9d0fec`). Only its owner can republish it.

1. Run `npm run docs:page`.
2. In Claude Code, read the artifact first with `get_artifact`. That gives the live `version` and its sharing (`read`).
3. Publish `build/usage-page/index.html` as `index.html` to the same slug, with:
   - `base_version` set to that version;
   - `shared_live` set to the `read` value whenever it is `users`, `org` or `public`.
4. Keep the title and the link unchanged.

Never create a second artifact for the guide.

## Finish

```bash
npm run validate
npm test          # includes the docs drift tests: versions, counts, links, catalog, component inventory, web page build
npm run evals
```

CI runs the same checks on every pull request (Linux, Windows and macOS; Node 20 and 24), including the docs drift tests.

Then write the docs report in the PR template's checklist and in the final message.
