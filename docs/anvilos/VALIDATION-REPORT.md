# Anvilos 0.2.0 Validation Report

## Inventory

- 7 Claude Code plugins (all at 0.2.0)
- 97 skills (95 from 0.1.0, plus `change-impact-analysis` and `delivery-retrospective`)
- 57 specialist agents; the 16 orchestrator-routed ones have full contracts
- 20 slash commands (18, plus `/anvilos-core:impact` and `/anvilos-core:improve`)
- 13 native dynamic workflow modules; 23 portable playbooks; 9 templates; 11 integration guides
- Full Delivery Orchestrator engine: 26 library modules, 18 CLI command handlers, 5 data files, 2 JSON schemas
- 3 hooks: SessionStart, SubagentStart, PreToolUse (Bash guard)

## Environment

- Windows 11 Pro 10.0.26300
- Node.js v26.7.0
- Python 3.14.5
- Claude Code 2.1.332
- Date: 2026-12-03 · branch `feat/full-delivery-orchestrator`

## Checks performed

| Check | Command | Result |
|---|---|---|
| Structural validation (manifests, frontmatter, workflow parse, engine-path rules, routed-agent contracts) | `npm run validate` | **PASS**: `Plugins: 7; skills: 97; agents: 57; commands: 20; dynamic workflows: 13` |
| Node tests: engine units, CLI, hooks, skills, agents, commands, docs, validator, v0.1.0 tests | `npm test` (`node scripts/run-tests.mjs anvilos-tests`) | **220 tests, 220 pass, 0 fail** after this report was written. The run immediately before it showed 219/220; the one failure was this report's own docs test, which then passed |
| Python SEO helper tests | `python -m unittest discover -s anvilos-tests -p "test_*.py"` | **Ran 10 tests, OK** |
| Orchestration eval scenarios (spec §38, 14 scenarios) | `npm run evals` | **14 tests, 14 pass, 0 fail** (duration ≈ 5.7 s); details in `evals/orchestration/RESULTS.md` |
| Native plugin validation | `claude plugin validate plugins/<name>` ×7 | **✔ Validation passed** for anvilos-core, anvilos-domain-packs, anvilos-engineering, anvilos-integrations, anvilos-operations, anvilos-quality, anvilos-seo |
| R1 spike: `${CLAUDE_PLUGIN_ROOT}` substitution in commands and skills | `claude -p --plugin-dir <spike>` (session only) | **Substituted** in both command and skill text; `${CLAUDE_SKILL_DIR}` also substituted. See `specs/spike-r1-r2.md` |
| R2 spike: PreToolUse `ask` JSON shape | `claude -p --plugin-dir <spike> --permission-mode default` | **Honoured.** In print mode the call was blocked with our reason (an ask can't be answered non-interactively) |
| Windows `.cmd` execution via `evidence run` | `evidence run -- npm --version` | `executed-passed`; arguments with cmd metacharacters refused |

## Not performed

- **Live model-behaviour evaluations** (`evals/orchestration/live/scenario-01…14.md`): NOT RUN. The automated suite proves engine enforcement, not that a model following the skill behaves as expected.
- **Interactive confirmation of the PreToolUse "ask" prompt:** not yet observed in an interactive session. See the smoke-install section, recorded after Task 18.
- **macOS and Linux runs.** The code uses `node:path`, has no shell, and enforces LF line endings, but tests ran only on Windows.
- **Provider, MCP and production integrations:** none were connected. No deployment, migration, publication or remote write was performed.

## Interpretation

These checks establish:
- package structure;
- the behaviour of the engine's rules (state, contract, gates, evidence, quality, recovery, budgets, guard) under automated tests and the 14 scenarios;
- native plugin validity in Claude Code 2.1.332.

They do **not** certify model behaviour, provider integrations, production safety or regulatory compliance. Approval records are an audit trail, not authentication. Test representative commands in the exact Claude Code version and project where Anvilos will be used.
