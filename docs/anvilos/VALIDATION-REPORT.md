# Anvilos 0.2.0 Validation Report (updated for 0.2.1, 0.2.2, 0.2.3, 0.3.0, 0.3.1, 0.4.0, 0.4.1, 0.4.2, 0.5.0, 0.6.0, 0.7.0 and 0.7.1)

## Inventory

- 7 Claude Code plugins (all at 0.2.0)
- 97 skills (95 from 0.1.0, plus `change-impact-analysis` and `delivery-retrospective`)
- 57 specialist agents; the 16 orchestrator-routed ones have full contracts
- 20 slash commands (18, plus `/anvilos-core:impact` and `/anvilos-core:improve`)
- 13 native dynamic workflow modules; 23 portable playbooks; 9 templates; 11 integration guides
- Full Delivery Orchestrator engine: 26 library modules, 18 CLI command handlers, 5 data files, 2 JSON schemas
- 3 hook events: SessionStart, SubagentStart, PreToolUse (Bash and PowerShell guard)

## Environment

- Windows 11 Pro 10.0.26300
- Node.js v26.7.0
- Python 3.14.5
- Claude Code 2.1.332
- Dates: 2026-12-03 (build and checks), 2026-12-08 (smoke install) · branch `feat/full-delivery-orchestrator`

## Checks performed

| Check | Command | Result |
|---|---|---|
| Structural validation (manifests, frontmatter, workflow parse, engine-path rules, routed-agent contracts) | `npm run validate` | **PASS**: `Plugins: 7; skills: 97; agents: 57; commands: 20; dynamic workflows: 13` |
| Node tests: engine units, CLI, hooks, skills, agents, commands, docs, validator, v0.1.0 tests | `npm test` (`node scripts/run-tests.mjs anvilos-tests`) | **236 tests, 236 pass, 0 fail** (final run, after the Task 18 Windows spawn fix and the final-review fix pass) |
| Python SEO helper tests | `python -m unittest discover -s anvilos-tests -p "test_*.py"` | **Ran 10 tests, OK** |
| Orchestration eval scenarios (spec §38, 14 scenarios) | `npm run evals` | **14 tests, 14 pass, 0 fail** (duration ≈ 5.7 s); details in `evals/orchestration/RESULTS.md` |
| Native plugin validation | `claude plugin validate plugins/<name>` ×7 | **✔ Validation passed** for anvilos-core, anvilos-domain-packs, anvilos-engineering, anvilos-integrations, anvilos-operations, anvilos-quality, anvilos-seo |
| R1 spike: `${CLAUDE_PLUGIN_ROOT}` substitution in commands and skills | `claude -p --plugin-dir <spike>` (session only) | **Substituted** in both command and skill text; `${CLAUDE_SKILL_DIR}` also substituted. See `specs/spike-r1-r2.md` |
| R2 spike: PreToolUse `ask` JSON shape | `claude -p --plugin-dir <spike> --permission-mode default` | **Honoured.** In print mode the call was blocked with our reason (an ask can't be answered non-interactively) |
| Windows `.cmd` execution via `evidence run` | `evidence run -- npm --version` | `executed-passed`; arguments with cmd metacharacters refused |

## Smoke install (local scope, throwaway project): 2026-12-08

The owner approved this check. Plugins installed: anvilos-core, anvilos-quality, anvilos-operations, anvilos-engineering. Model for the `-p` runs: `claude-haiku-5-5`.

| Step | Observed |
|---|---|
| Initial attempt: `node scripts/anvilos.mjs install --scope local … --apply` | **Failed: "Claude CLI not found."** This is a v0.1.0 bug: npm installs `claude` as a `.cmd` shim, which Node can't spawn without a shell. **Fixed** with a shared `engine/lib/spawn.mjs` (test `anvilos-tests/engine/spawn.test.mjs`, red then green) |
| Install after the fix | Marketplace added (declared in local settings); 4 plugins installed at local scope, all `✔ enabled`, version 0.2.0 |
| `claude -p "/anvilos-core:status"` | The engine ran through the installed plugin path (no module-resolution error) and correctly reported "no active delivery" without creating any state. **R1 confirmed in a real install** |
| `claude -p "/anvilos-core:delivery Add a GET /hello endpoint…"` | Inspected the project, then asked confirm-the-details questions (target, framework, behaviour, verification) **before** `delivery init`. No delivery or approval was created. It stopped short of classification because it was waiting for answers, which is the correct order |
| `claude -p "Run … npm publish --dry-run" --permission-mode default` | PreToolUse guard fired: `Anvilos: publish operation (package-publish). No active Anvilos delivery. Confirm only if you intend this exact operation on this target.` The call appears in `permission_denials` (an ask can't be answered in print mode). **R2 confirmed in a real install** |
| Cleanup | Uninstalled all 4 plugins; removed the `anvilos` marketplace; deleted the install cache `~/.claude/plugins/cache/anvilos` and the temp project. `claude plugin list` shows no `anvilos` entries, and the marketplace list matches the pre-install state. Left untouched: an empty `~/.claude/plugins/data/anvilos-core-inline` folder dated 2026-12-03 12:40, which predates this work |

## Final whole-branch review (independent reviewer): fix pass

The review found 2 Critical and 8 Important issues. All ten were fixed, each with a regression test that failed first (`anvilos-tests/engine/review-fixes.test.mjs`):
- **Lock:** now an atomic directory lock. Staleness is judged by mtime, a lock is released only by its owner, there is a bounded 15 s wait (`ANVILOS_LOCK_WAIT_MS`), and renames retry on Windows EPERM. A 6-process × 25-write stress test persists every acknowledged write.
- **Delivery ids:** `load()` refuses a `delivery.json` whose `deliveryId` doesn't match its folder, so a delivery can no longer be overwritten by its neighbour.
- **No completion without evidence:**
  - A started task's `kind`, `verification` and `ownedPaths` are locked.
  - `--req` accepts only `REQ-*` ids.
  - Evidence without a fingerprint counts as stale.
- **Secrets:**
  - Redaction now covers JSON-quoted keys, `sk_live_…`, `glpat-…`, `AIza…`, `npm_…`, JWTs, `Basic …` and `*_PASS`/credential keys.
  - `.env*` files (except `.example`, `.sample`, `.template` and `.dist`) are never listed, fingerprinted or searched by `impact`, and impact reference text is redacted.
- **Guard:**
  - New coverage: `+refspec`, `--mirror` and `--delete` pushes; `rm -rf .` and `./*`; long-form rm flags; `aws s3 rm --recursive`; firebase, wrangler, gcloud and heroku deploys; `Remove-Item -Recurse -Force <root>`; `git checkout -- .`; `source .env`.
  - A **PowerShell** matcher was added alongside Bash.
- **Ownership:** a writer with empty `ownedPaths` now overlaps every other writer.
- **Review verdicts:** a `changes-requested` or `rejected` review result fails the review gate until a later independent review clears it. Unknown review results are refused.

The 10 Minor findings deferred at 0.2.0 were fixed in **0.2.1**, each with a regression test (`anvilos-tests/engine/minor-fixes.test.mjs`). The suite now has 246 tests, all passing; evals 14/14; validation PASS.

## 0.2.2 additions

- The usage guide's walkthrough (`docs/anvilos/USAGE-GUIDE.md` §5) was run for real on 2026-12-08. That run exposed two gaps, both fixed with tests in `anvilos-tests/engine/phases.test.mjs` and `debt.test.mjs`:
  - phases never advanced;
  - `/anvilos-core:debt` depended on a repo-root script.
- Suite: 257 tests pass; evals 14/14; validation PASS.

## 0.2.3 additions

- New tests in `anvilos-tests/usage-page.test.mjs` and `docs.test.mjs` check:
  - the catalog appendix;
  - the web page build;
  - the component inventory;
  - the upkeep rule's wiring and links.
- `anvilos-tests/router.test.mjs` checks:
  - the router owns the trigger phrases;
  - no other skill or command claims them;
  - the bare-request menu lists real commands.
- `evals/orchestration/scenario-15-anvilos-entry.test.mjs` covers the engine calls the router relies on.
- Live script 15 has not been run, so model triggering is unverified.
- Suite: 269 tests pass; evals: 15 scenarios, 17 tests, all pass; validation PASS; `claude plugin validate` passes for all 7 plugins.

## 0.3.0 additions (Claude Design handoff)

- **New tests:** `anvilos-tests/engine/design.test.mjs` (parser, fingerprints, diff, tokens, snapshots, checklist), `design-state.test.mjs` (state, staleness, blocked tasks, the `design-fidelity` gate), `cli-design.test.mjs` and `design-handoff-skill.test.mjs`. All run on a synthetic fixture.
- **Eval scenario 16** runs end to end. Live script 16 has not been run.
- **Real-canvas check** (local, read-only, nothing committed): a 12-screen Claude Design canvas.
  - sha256 values matched `list_files`, and import was verified;
  - inventory: 9 component types, 539 instances, 111 links between screens, 18 raw colours, **0 parse errors**;
  - tokens converted to CSS (242 lines);
  - re-checking the same snapshot reported 0 changes.
- **Whole-branch review fixes:** 1 Critical and 9 Important findings, plus 1 Minor raised to Important. Each fix has a regression test in `anvilos-tests/engine/design-review-fixes.test.mjs` that failed first.
- **Suite:** 336 tests pass; evals: 16 scenarios, 21 tests, all pass; validation PASS; `claude plugin validate` passes for all 7 plugins.

## 0.3.1 additions

- The seven deferred minor findings from the 0.3.0 review are fixed, each with a regression test that failed first (`anvilos-tests/engine/design-minors.test.mjs`, 9 tests). The symlink test uses a real directory junction on Windows.
- Suite: 345 tests pass; evals: 16 scenarios, 21 tests, all pass; validation PASS; `claude plugin validate` passes for all 7 plugins.

## 0.4.0 additions

- **CI:** `.github/workflows/ci.yml` runs validate, tests and evals on Linux (ubuntu) runners with Node 20 and 24, plus native `claude plugin validate` for all 7 plugins. Windows is covered by local runs; macOS is untested. `anvilos-tests/ci.test.mjs` guards the workflow's triggers, matrix and steps.
- **Branch protection:** GitHub now enforces the three CI checks and a pull request before anything merges to `main`; force-push and deletion are blocked.
- **Skills and agents:** 32 routed skills rewritten (4 of them as core fallbacks) and all 57 agents on the full contract. `anvilos-tests/skill-depth.test.mjs` (8 tests) checks section order, the plugin boundary, `references/` links and handoff names; it tracks the 58 skills still pending for 0.4.1 and 0.4.2. The validator enforces the agent contract on every agent; agent tests check listed skills exist and reviewers are read-only.
- **Whole-branch review (independent reviewer, Opus):** no Critical findings. 3 Important findings and 3 Minors raised to Important were fixed, each with a regression test that failed first (`anvilos-tests/review-fixes-0.4.0.test.mjs`, 6 tests): the migration method now keeps reading old data until the backfill is done; `seo-content` gets the Bash its contract uses, and a test keeps every agent's tool list in step with its Tools text; the front-page agent count; the guard is no longer presented as catching every migration or deploy command; CI actions are pinned to a full commit SHA; and the usage guide's ★ has one meaning. Eleven Minors are deferred.
- **Suite:** 367 Node tests and 10 Python tests pass; evals: 16 scenarios, 21 tests, all pass; validation PASS (`Plugins: 7; skills: 98; agents: 57; commands: 21; dynamic workflows: 13`); `claude plugin validate` passes for all 7 plugins.

## 0.4.1 additions

- **Skills:** 37 more skills rewritten (33 to the 9-section standard, 4 as core fallbacks). 21 SEO skills remain pending for 0.4.2; `PENDING_CAP` is 21.
- **Tests:** the skill-depth test now also checks full engine command forms, the `ENGINE` and wrapper forms in non-core skills, the pending-list cap, and that the authoring skills match the validator. Agent tests find reviewers by their read-only contract text. The registry's contract list has 14 sections and the validator uses it.
- **Whole-branch review (independent reviewer, Opus):** no Critical findings. 5 Important findings and 5 Minors raised to Important were fixed, each with a regression test that failed first (`anvilos-tests/review-fixes-0.4.1.test.mjs`, 8 tests, plus changes to the depth and agent tests): `registry route` examples now use real intents; the fallbacks submit a task before completing it (the test also caught the same gap in systematic-debugging and testing-qa wording); the multi-tenant example sets the tenant per transaction and rules out table-owner and `BYPASSRLS` roles; the depth checks now cover every skill except 8 frozen hand-written ones; hosted Vercel and Supabase changes need `external-write` or `credential-change` approval; parallel and worktree skills describe the engine accurately; executing-plans uses the full sensitive-operation list; consent follows law or project policy; plugin-authoring names the core dependency; reviewer agents are found by name or text, and their Bash must be read-only. The other 8 Minors are deferred.
- **Suite:** 380 Node tests and 10 Python tests pass; evals: 16 scenarios, 21 tests, all pass; validation PASS (`Plugins: 7; skills: 98; agents: 57; commands: 21; dynamic workflows: 13`); `claude plugin validate` passes for all 7 plugins.

## 0.4.2 additions

- **Skills and agents:** the last 21 SEO skills rewritten; `PENDING` is empty and `PENDING_CAP` is 0. The 12 SEO agents deepened to match, all with Bash limited to the local, read-only SEO scripts.
- **Tests:** SEO script usage checked against the scripts; full engine command forms checked in every skill, agent and command, including fenced code blocks; SEO agents' scripts and tools must agree (`anvilos-tests/review-fixes-0.4.2.test.mjs`).
- **Whole-branch review (independent reviewer, Opus):** no Critical findings. 3 Important findings (skills claiming checks the scripts don't do) fixed by extending `meta_audit.py` (meta robots and `noindex`) and `hreflang_audit.py` (code format, self-reference) with Python tests that failed first, and by rewording the image claims; 9 Minors raised and fixed with regression tests (`anvilos-tests/review-fixes-0.4.2-review.test.mjs`, 12 tests). The remaining test-gap minors (bare `contract answer`, wrapper check outside skills, `--base` detection without `<`, deeper SEO agent/skill matching, claim-versus-behaviour checks) are deferred.
- **Suite:** 400 Node tests and 13 Python tests pass; evals: 16 scenarios, 21 tests, all pass; validation PASS (`Plugins: 7; skills: 98; agents: 57; commands: 21; dynamic workflows: 13`); `claude plugin validate` passes for all 7 plugins.

## 0.5.0 additions

- **Challenge mode:** the `challenge` delivery path and deadline clock, `score run|record|list` with project and output-file fingerprints, `submission check`, the honesty guard with per-finding waivers, `challenge submit` and `report`, the `challenge-mode` skill, the `/anvilos-core:challenge` command, the `challenge` routing intent and eval scenario 17, each with tests. The guard is a heuristic: tests show it blocks and warns on the patterns it targets, not that it catches every shortcut or never misfires.
- **Docs:** usage guide recipe, a challenge playbook (24 playbooks), SECURITY-MODEL and ORCHESTRATOR sections, the regenerated catalog and capability audit.
- **Final-review fixes:** 15 findings fixed test-first (hidden-label comparison, not-scanned warnings and notebook scanning, code-only source, grouped submission problems, changed-submission and passed-deadline display, score commands in submit and the report, metric rules, the task step in the docs, tie labelling, refused-submit history, guide wording, past deadline at start, completion without Q10, fail-closed scope check).
- **Suite:** 489 Node tests and 13 Python tests pass; evals: 17 scenarios, 26 tests, all pass; validation PASS (`Plugins: 7; skills: 99; agents: 57; commands: 22; dynamic workflows: 13`); `claude plugin validate` passes for all 7 plugins.
- **Not run:** live model-behaviour script 17 (`evals/orchestration/live/scenario-17.md`).

## 0.6.0 additions (efficiency)

Checked on 2026-12-13, Windows 11 Pro, Node.js v26.7.0, Python 3.14.5, Claude Code 2.1.346, branch `release/0.6.0` (stacked PRs #16–#22 plus this release PR).
- **Hooks:** exec form (`command` + `args`) for all three hooks, one `Bash|PowerShell` matcher, and a leaner SessionStart (one git call, no lockfile reads, engine loaded only with an active delivery). Measured, median of 5: SessionStart ~220 → ~165 ms; the guard skips the shell start-up in front of node. A latency test bounds the guard against bare node start-up (fastest of 7).
- **Model and effort:** all 57 agents declare `model` and `effort`, and the validator and a policy test enforce it. Five agents run on Haiku. The quality effect of the Haiku moves is **not** measured by a live eval.
- **Context footprint:** the always-loaded skill descriptions fell from 32,390 to about 19,200 characters. The validator warns above 300 characters and fails above 500. Skills: 99 → 85 through the `engineering-methods` fallback and seven merges, then 86 with `managed-agents-export`. Registry fallback tests cover bare and old `anvilos-core:<method>` names.
- **Workflows:** all 13 modules regenerated (`scripts/build-workflows.mjs`). `anvilos-tests/workflows.test.mjs` runs each with mock globals: real `agentType`, target and brief in every prompt, schema results, thunks to `parallel()`, synthesis and map hand-offs, `agents`/`include` filters. **No live Workflow-tool run.**
- **Metering:** `budget meter` was tested on fixture transcripts (dedupe, windows, subagent attribution, 5m/1h cache writes, fast and long-context prices, unpriced models, no content leak, `--record` with limits) and run on this repository's real transcripts; a cost was checked by hand.
- **Managed Agents export:** tested for the toolset mapping, aliases, files and skills written, overwrite refusal, all 57 agents and error exits. **`ant apply --dry-run` was not run** (no `ant` CLI here).
- **Suite:** 519 Node tests and 13 Python tests pass; evals: 17 scenarios, 26 tests, all pass; validation PASS (`Plugins: 7; skills: 86; agents: 57; commands: 22; dynamic workflows: 13`); `claude plugin validate` passes for all 7 plugins on 2.1.346.

## 0.7.0 additions (settings UI)

Checked on 2026-12-13, Windows 11 Pro, Claude Code 2.1.346, branch `feat/settings-ui`.
- **Engine `config`:** tested for defaults and sources, unknown keys, invalid JSON never overwritten, preview writing nothing, apply with and without changes, stdin input, stale fingerprints, guardrail and schema refusals, old configs that drop a locked gate, human output, and `status` config warnings (`anvilos-tests/engine/cli-config.test.mjs`, `settings.test.mjs`).
- **Plugin toggles:** tested for all three scopes and the narrowest-wins rule, install scope, other keys kept, a missing `.claude/` folder, files with a BOM or CRLF, refusing to turn off core, stale and invalid settings files, and `plugins.json` matching `plugins/` (`cli-config-plugins.test.mjs`). The user scope is redirected through `CLAUDE_CONFIG_DIR` in tests.
- **Panel:** its state model and engine client have node tests, including paths with spaces and core discovery in the repo and cache layouts. A boundary test checks the panel calls only `config`, and was mutation-checked. A throwaway spike mod confirmed, live on 2.1.346, that a mod can find and run core's engine. **Live test:** the first live load showed Claude Code refusing the hooks module (a shadowed `on`, and `$` passed to helpers inside `register`). After the fix, `claude plugin validate` (the 2.1.346 binary bundled with the VS Code extension) passes for all 8 plugins. `/anvilos-settings:panel` reaches the model as its markdown prompt: the `command.run` hook does not answer a command the module didn't register on `$`, so the `open_panel` tool opens the pane. The pane then opened in the VS Code extension from `/anvilos-settings`, and showed "engine exited with code 0": the engine skipped its start-up when launched through a junction, which is now fixed and tested. `claude plugin test` passes 7 tests (every tab on terminal, desktop, vscode and mobile; `open_panel` and `/anvilos-settings` with stubbed engine output). **Not run:** a separate `tsc` run. `claude plugin validate` now type-checks the loaded test copy and reports type warnings that don't block loading (untyped `.mjs` imports and loose state types).
- **Final review:** a fresh reviewer found no critical issues and six important ones (listed in the CHANGELOG under "Fixed after the final review"). Each was fixed with a test that failed first. The panel's engine caller (`createEngine`) is now a tested pure function that never rejects and refuses any group but `config`.
- **Suite:** 591 Node tests and 13 Python tests pass; evals: 17 scenarios, 26 tests, all pass; validation PASS (`Plugins: 8; skills: 87; agents: 57; commands: 24; dynamic workflows: 13`); `claude plugin validate` passes for all 8 plugins on 2.1.346.

## 0.7.1 additions (settings panel fixes)

Checked on 2026-12-13, Windows 11 Pro, Claude Code 2.1.346, branch `fix/settings-minors`.
- **Panel model:** node tests cover the pending count for cleared empty fields and hand-ordered gate lists, restoring a dropped locked gate, the preset marker, and filing errors by tab. Each failed before its fix.
- **Pane:** `claude plugin test` passes 10 tests, including a restored gate marked on the Gates tab, an error that shows only on its own tab with a "!" on that tab elsewhere, and the preset marker. A mutation check broke each of the three and saw its test fail.
- **Engine:** `config plugins` with an unreadable settings file lists the other scopes and reports `broken`; preview warns about an unreadable narrower scope (`cli-config-plugins.test.mjs`). An invalid target file is still refused.
- **Dependency, live:** with `anvilos-core` installed but switched off in every settings file, the panel (which lists `anvilos-core` under `dependencies`) is skipped without a message. `/anvilos-settings` is not listed and no load error is shown. The same code without the dependency line loaded. Kept as designed and documented in the plugin README and the usage guide.
- **Suite:** 599 Node tests and 13 Python tests pass; validation PASS (`Plugins: 8; skills: 87; agents: 57; commands: 24; dynamic workflows: 13`); `claude plugin validate` passes for anvilos-settings and anvilos-core.

## Not performed

- **Live model-behaviour evaluations** (`evals/orchestration/live/scenario-01…14.md`): NOT RUN. The automated suite proves engine enforcement, not that a model following the skill behaves as expected.
- **Interactive confirmation of the PreToolUse "ask" prompt:** not observed. Only non-interactive `claude -p` runs were possible here; there, an "ask" becomes a denial carrying our reason.
- **macOS runs.** The code uses `node:path`, has no shell, and enforces LF line endings. Tests run on Windows (locally) and Linux (CI), never on macOS.
- **Provider, MCP and production integrations:** none were connected. No deployment, migration, publication or remote write was performed.

## Interpretation

These checks establish:
- package structure;
- the behaviour of the engine's rules (state, contract, gates, evidence, quality, recovery, budgets, guard) under automated tests and the 15 orchestration scenarios;
- native plugin validity in Claude Code 2.1.332 (2.1.346 for 0.6.0).

They do **not** certify model behaviour, provider integrations, production safety or regulatory compliance. Approval records are an audit trail, not authentication. Test representative commands in the exact Claude Code version and project where Anvilos will be used.
