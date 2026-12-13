# Changelog

## 0.7.1 — Settings panel fixes (2026-12-13)
GitHub release: [v0.7.1](https://github.com/justineacosta/anvilosfdo/releases/tag/v0.7.1). Tag `v0.7.1`.

These fix the small issues deferred from the 0.7.0 review.

- **Pending count:** an empty budget field cleared again, or a gate list that only differs in order, no longer counts as a pending change.
- **Required gates:** if `.anvilos/config.json` dropped the scope or release gate, the panel queues it to be restored, and the Gates tab marks it "restored on save" instead of showing it as already on.
- **Preset marker:** the Preset tab marks the preset your settings match ("Your settings match Balanced"), or says they match none.
- **Errors where they belong:** an engine refusal shows on the tab whose setting it is about, and other tabs get a "!". Preview re-reads the file first, so it never compares against an old copy.
- **Broken settings file:** `config plugins` lists the scopes it can read and flags an unreadable settings file ("Unreadable: local settings …") instead of failing outright. Preview warns when a narrower scope can't be read. Saving to a scope whose file is broken is still refused.
- **Types:** the panel's `.mjs` modules have type declarations, and its stored values are shape-tagged, so a reload ignores what 0.7.0 stored. `claude plugin validate` and `claude plugin test` (10 tests) pass.
- **Docs:** the usage guide and the plugin README name `/anvilos-settings` as the direct way to open the panel, and say the panel needs `anvilos-core` switched on. With core installed but off, Claude Code skips the panel without a message (checked live).

## 0.7.0 — Settings UI (2026-12-13)
GitHub release: [v0.7.0](https://github.com/justineacosta/anvilosfdo/releases/tag/v0.7.0). Tag `v0.7.0`.

- **Set up Anvilos without editing JSON:** `/anvilos-core:settings` (a new command and the `anvilos-settings` skill: 87 skills, and 24 commands with the panel) walks through presets, autonomy, gates per job size, budgets and which Anvilos plugins are on, with selection menus. It shows every change as old → new and saves only after you confirm. The router menu ("use anvilos") lists it.
- **A settings panel beside the chat:** the new eighth plugin, `anvilos-settings`, opened with `/anvilos-settings:panel`. It has tabs for Preset, General, Gates, Budgets and Plugins, a pending-change count, then Preview and Save. A one-time toast points to it in a project with no `.anvilos/config.json`. It is a function-hook plugin, verified on Claude Code 2.1.346; older builds don't load it, and the command above covers them.
- **Engine `config` command (the only writer):** `config show`, `presets`, `preview` and `apply --expect <fingerprint>` for `.anvilos/config.json`; `config plugins` and `config plugins preview|apply` for `enabledPlugins` in local, project or user Claude Code settings.
  - Changes merge: objects merge, arrays replace, `null` removes a key.
  - Previews compare effective settings, defaults included.
  - A save is refused if the file changed since the preview (`STALE`).
  - Unknown keys are kept, and writes are atomic.
  - New engine modules `settings.mjs` and `claude-settings.mjs` (39), and data file `plugins`.
- **Guardrails:**
  - Every job size keeps the scope and release gates (`GUARDRAIL`).
  - Autonomy stays at 1–4 (`INVALID`).
  - anvilos-core can't be turned off (`CORE_REQUIRED`).
  - Guarded-command patterns are read-only in the UI.
  - A hand-edited config that already drops a locked gate still loads, `status` shows `configWarnings`, and the UI won't save until the gate is restored.
- **Presets:** Balanced (today's defaults), Lean (standard jobs at scope + release, fewer dispatches and retries, token and cost caps of 1.5M/$3, 6M/$12 and 15M/$30), and Strict (more gates, one parallel writer, two retries).
- **Token and cost limits in the schema:** `budgets.<size>.estimatedTokens` and `estimatedCostUsd`. The engine already enforced them; they are now documented and validated. They use metered numbers after `budget meter --record`.
- **Plugin boundary exception:** `anvilos-settings` is the only non-core plugin that runs the engine, and only its `config` group. `anvilos-tests/settings-panel.test.mjs` enforces this, and ORCHESTRATOR and SECURITY-MODEL record it.
- **Fixed after the final review:**
  - `config show` now agrees with what the engine loads. A config with a UTF-8 BOM loads everywhere; before, `loadConfig` refused it. Schema errors are listed as `invalid`, and a wrong-typed file no longer crashes the text view.
  - Balanced and Strict clear the token and cost caps a Lean preset wrote.
  - `config plugins preview` warns when a narrower scope overrides the change, and refuses the same plugin in `--enable` and `--disable`.
  - In the panel:
    - engine calls never hang it (a spawn failure or timeout becomes an error, and core is looked up again);
    - a failed or stale save keeps your edits;
    - capability preference is editable;
    - edit-view buttons have no hotkeys, so typing can't press Cancel.
- **Fixed in the live test:** Claude Code refused to load the panel's hooks module, so the pane never opened. A local variable named `on` hid the `on` that registers hooks, and the panel's helpers were defined inside `register`, where Claude Code doesn't allow passing `$`. The helpers now sit at the top of the module, the engine is located again on each call, and environment reads use literal names. A test now fails if `on`, `$` or `next` is redeclared. The fallback in `/anvilos-settings:panel` now says the plugin hasn't loaded, instead of saying Claude Code is too old.
  - New `/anvilos-settings` command: the plugin answers it itself, so the pane opens straight from your keystroke. `claude plugin test` now draws every tab on all four surfaces and drives both ways of opening the pane.
  - The engine (`cli.mjs`) did nothing, and exited 0, when started through a symlink or junction, because it compared the start-up path with its own path without resolving links. It now compares real paths. The panel showed this as "engine exited with code 0".
- **Docs:** the usage guide (§2.4 settings, the command tables, limits; the out-of-date "metering is roadmap P4" line is gone), README, ANVILOS.md, CLI, the engine reference, COMPATIBILITY, SECURITY-MODEL, ORCHESTRATOR, the core README and a new plugin README. The spike notes are in `docs/anvilos/specs/spike-settings-panel.md`.

## 0.6.0 — Efficiency (2026-12-13)
GitHub release: [v0.6.0](https://github.com/justineacosta/anvilosfdo/releases/tag/v0.6.0). Tag `v0.6.0`.

- **Faster hooks:** all three hooks run in exec form (`"command": "node"` plus the script in `args`), so Claude Code starts `node` directly instead of through a shell (Git Bash on Windows); the two PreToolUse entries are one `Bash|PowerShell` matcher. SessionStart makes one `git status --short --branch` call instead of two, checks project markers by existence instead of reading lockfiles, and loads the engine only when `.anvilos/active` exists. Measured on Windows 11 (median of 5): SessionStart ~220 → ~165 ms; the guard drops the shell start-up in front of node on each Bash/PowerShell call. Exec form is verified on Claude Code 2.1.346 (COMPATIBILITY.md).
- **Model and effort routing:** every agent now declares `effort` (low, medium, high or xhigh) by role, and the validator rejects an agent without a valid `model` and `effort`. Four read-heavy or structured-writing agents move to Haiku: `context-curator` and `workflow-state-auditor` (low), `documentation-specialist` and `product-analyst` (medium); `codebase-scout` was already Haiku (now low). Architects and security reviewers run on Opus at `xhigh`; implementers and reviewers on Sonnet at `high`; SEO specialists, planners and provider specialists at `medium`. The policy table is in AGENT-REGISTRY.md; CAPABILITY-AUDIT and the usage-guide catalog gained an Effort column.
- **Smaller always-on context:** the 77 skill descriptions not being merged or replaced were rewritten as trigger text (about 26,500 → 18,500 characters), and the router's description was cut from 571 to under 300. The validator now warns on a skill description over 300 characters and fails over 500; skill-authoring and agent-authoring say so.
- **Leaner skill bodies:** detail moved into on-demand references: `delivery-orchestrator` (14.6 → 11.1 KB, new `references/operations.md`), `claude-design-handoff` (10.5 → 9.5 KB, `references/changes-and-manual-route.md`), `challenge-mode` (9.8 → 8.6 KB, `references/evidence-and-example.md`). Every section heading, engine command form and rule the tests check stays in SKILL.md.
- **85 skills instead of 99 (breaking for direct skill names):**
  - The 8 bundled copies of core methods (brainstorming, writing-plans, executing-plans, subagent-driven-development, systematic-debugging, test-driven-development, finishing-a-development-branch, worktree-management) are replaced by one fallback skill, `anvilos-core:engineering-methods`, with one reference file per method. The registry resolves those bare names, and the old `anvilos-core:<method>` names, to an installed skill first (for example superpowers) and to `engineering-methods` otherwise; `registry route` shows `(method: …)`. Eight descriptions no longer load into every session.
  - Seven merges, with the merged skill's method kept as a reference file: `using-anvilos` → `anvilos`; `test-automation-engineering` → `testing-qa`; `external-service-integration` → `integration-engineering`; `seo-content-brief` → `seo-content`; `seo-sxo` → `seo-page`; `deployment-release` → `release-management`; `ai-agent-engineering` + `ai-automation-engineering` → `ai-engineering`. Agents, skills, commands, routing and evals now name the merged skills.
  - Migration: anything that invoked a removed skill by its qualified name should use the merged skill (list above) or the bare method name.
- **Native workflows do less redundant work:** all 13 modules were regenerated from one spec. Each step now runs the real specialist (`agentType`), so its contract, tools, model and effort apply (before, every step ran as a generic workflow agent); the target and the active delivery's brief are in every prompt (before, `target` was computed but never sent); results come back schema-validated; `parallel()` receives functions, as the Workflow API requires. `brownfield-audit` and `fullstack-integration` map the code once with `codebase-scout` and share the map; `release-readiness`, `incident-triage` and `seo-site-audit` synthesize after every review (before, `release-manager` was asked to synthesize in parallel with the reviews it needed). New `agents` and `include` arguments skip steps that don't apply. `anvilos-tests/workflows.test.mjs` runs every module with mock globals.
- **Real token and cost metering:** `budget meter` reads the usage Claude Code logged for this project, subagents included (usage fields only, never content), and reports requests, tokens, cache hit rate and cost per model and per agent from a dated price table (`engine/data/pricing.json`, list prices as of 2026-11-03, including 5-minute and 1-hour cache writes, fast mode and Haiku 5.5's long-context rates). `--record` stores it in the delivery; token and cost limits then use real numbers, and the brief and Q10 facts show them. New engine module `meter.mjs` (36) and data file `pricing`.
- **Managed Agents export:** `export managed-agents --agents <…|all> --out <dir>` turns Anvilos agents into Claude Managed Agents files for `ant apply` (model alias → current model ID with the agent's effort, `agent_toolset_20260401` limited to the agent's own tools with web off, the bundled skills it names, a `limited`-network cloud environment, and a preamble saying no Anvilos gates apply in sessions). Files only, never applied, no overwrite without `--force`. New skill `anvilos-integrations:managed-agents-export` (86 skills) and engine module `export.mjs` (37).
- **Tests:** exec-form hooks.json, PowerShell and non-guarded tools, project extra patterns through the hook, branch/dirty parsing from one git call, and a guard latency budget (at most 60 ms over bare `node` start-up).

## 0.5.0 — Challenge mode
Timed challenges (a prediction, algorithmic or build-a-system competition with a deadline and a score to beat) get their own lighter path, so the clock goes to the solution and not to ceremony.
- **A lighter delivery type, `challenge`:** `challenge start "<title>" --deadline +3h --kind prediction|algorithmic|system --metric … --direction max|min --target … --sample … --output … --hidden … --expected … --test-data …` creates a small, low-risk delivery with only the `scope` gate, only Q01 required and the `challenge-integrity` quality gate. `delivery init` does not create it.
- **A deadline clock:** `challenge status` and `status --brief` show the time left and a phase: explore (under 50%), converge (50-80%), secure (80-95%), submit-now (95% and over), over. `challenge deadline` moves the deadline only on the user's words, and every move is kept. Past the deadline everything still works and says so.
- **Fingerprinted scores:** `score run` executes the scoring command, parses the metric and records evidence fingerprinted over the whole project and the sha256 of the output file; `score record` adds manual scores (ranked best only in `system` challenges); `score list` shows the best against the target. A score is valid only for the files it was run on.
- **`submission check`:** validates a CSV predictions file against the sample (UTF-8, header, row count, ID set, empty cells, numeric columns) and records evidence.
- **An honesty guard, `challenge guard`:** a heuristic scan of the solution's source for reading hidden files, hardcoded expected outputs (blocks) and label lists, test-input lookups and training on test data (warnings). Blocks are waived one finding at a time with `challenge waive <G-id> --statement "<the user's words>"`; a waiver lapses when that file changes, and `approve --waiver challenge-integrity` is refused. **The guard is a heuristic, not proof of honesty:** it can be evaded and it can misfire.
- **`challenge submit` and `challenge report`:** submit prepares the final file and never uploads it; it refuses before scope approval, on an unwaived block, on a failed kind check, and when no score run matches the current files (for `prediction` the output must also match the scored file's hash). The report writes `reports/challenge.md`: settings, score timeline, dropped attempts, guard findings and waivers, the submission and time used.
- **Skill, command, routing and eval:** the `anvilos-core:challenge-mode` skill (99 skills), the `/anvilos-core:challenge` command (22 commands), a `challenge` routing intent, orchestration eval scenario 17 and live script 17 (not run). The usage guide has a new recipe, WORKFLOW-CATALOG a challenge entry, `docs/anvilos/workflows/challenge.md` a playbook (24), and SECURITY-MODEL and ORCHESTRATOR describe the guard and the path.
- **Fixed after the final review:**
  - the guard compares source literals with hidden CSV, TSV and text files too, so 10+ pasted hidden labels block even with a placeholder sample;
  - only code files are source (code extensions, build files, shebang scripts), so program logs, YAML and HTML no longer block; a source file the guard cannot read is a `not-scanned` warning; notebooks are scanned by their code cells, outputs stripped, at any size;
  - `submission check` groups problems by type with a count and the first rows, and caps what is stored and printed;
  - submissions store the file's sha256, and one whose file changed since shows as `(file changed since)` and no longer counts; past the deadline the brief says `deadline passed <time> (Xh ago)` and suggests submitting now or recording extra time;
  - submit and the report show each score's recorded command (recorded, not verified) and note a score run that did not write the output;
  - `--metric` is required for prediction challenges and defaults to `passed` for algorithmic; system challenges record manual scores without one; `score run` with no metric and no `--pattern` says so;
  - a tie with the best is labelled the best; refused submits are logged as `challenge.submit-refused`; submit fails closed without a scope gate; `challenge start` refuses a past deadline; `delivery complete` works for a challenge without Q10;
  - the skill, playbook and guide add the solution task (`task add`) before passing `--task`.

## 0.4.2 — Deeper SEO skills and agents; the deepening project is complete
- **21 SEO skills rewritten** to the 9-section standard in four groups: technical (technical, sitemap, images, international, schema, page), content (content, content-brief, keyword-research, topic-clusters, sxo, programmatic), market and data (analytics, drift, backlinks, competitor, local, ecommerce), and audit and AI answers (audit, geo, agentic-readiness). Each names the local scripts it can use with their real arguments, and keeps the no-crawling, no-invented-metrics rules. No skill uses the template skeleton any more; `PENDING` is empty.
- **12 SEO agents deepened:** each Method names the exact script commands; all have Bash and are instructed to use Bash only for the local, read-only SEO scripts (5 agents gained it), and report script runs in `checksRun`.
- **Stricter tests:** SEO script usages must match the scripts (`link_extract.py` needs `--base`; `--dimension` is `query` or `page`); full engine command forms are checked in every skill, agent and command, including fenced code blocks; the `anvilos <group>` wrapper check covers every engine group; SEO agents' scripts and tools must agree.
- **SEO scripts extended after the independent review:** `meta_audit.py` now reports `metaRobots` and flags `noindex` (so seo-drift and the technical checks can see it); `hreflang_audit.py` now flags invalid codes and a missing self-reference to the page's canonical. Both have Python tests that failed first.
- **Fixed after the independent review:** skills no longer claim `link_extract.py` sees images, `jsonld_audit.py` does more than a syntax check, `meta_audit.py` extracts name/address/phone or `sitemap_audit.py` lists URLs; faceted navigation now stops crawling of facets that never need indexing; seo-programmatic requires a real service area, a data-based threshold and human sample review; `es-la` is described as valid but meaning Laos; the seo hub explains that exit code 1 includes advisory items; SEO agents say how to find the scripts folder; the seo-schema agent proposes snippets for the implementer to verify; docs say SEO agents are *instructed* to use Bash only for the scripts; gate approvals in agents, commands and skill references are written in full.
- **Fixes:** full command forms in the release-manager agent, the release command, the delivery-orchestrator, anvilos and claude-design-handoff skills; workflow-authoring (WORKFLOW-CATALOG is edited by hand; resumability comes from the delivery record), ai-automation (calibrate the confidence threshold), skill-authoring (repo form of `registry audit`), incident-response (approval class per action), tool-discovery (the user asked for the PR); the usage guide's `link_extract.py` example now passes `--base`.

## 0.4.1 — Deeper skills, batch 2
- **37 more skills rewritten** from the shared template:
  - quality (4): performance-engineering, privacy-data-governance, reliability-review, test-automation-engineering;
  - operations (3) and engineering (2): cloud-devops, environment-configuration, incident-response, documentation-handoff, product-discovery;
  - integrations (7): browser-automation, github-integration, integration-testing, supabase-integration, tool-discovery, vercel-integration, webhook-engineering;
  - core (7): agent-authoring, minimal-complete-change, parallel-agent-work, plugin-authoring, skill-authoring, using-anvilos, workflow-authoring, plus 4 concise fallbacks (executing-plans, subagent-driven-development, finishing-a-development-branch, worktree-management);
  - domain packs (10): all of them, consistent with the matching domain-pack agents.
  Only the 21 SEO specialist skills remain, scheduled for 0.4.2.
- **Engine commands written in full** in the batch-1 skills: `approve --op … --statement`, `cr approve <CR-id>`, and `contract answer q09 --status answered --report reports/q09-recovery.md`.
- **Stricter tests:**
  - `PENDING_CAP` stops the pending-skill list from growing back;
  - non-core skills can't use the `ENGINE` placeholder or the `anvilos <group>` wrapper form either;
  - rewritten skills must write engine commands in full;
  - the authoring skills must name what the validator requires (the 14 agent sections, the 9 skill sections, the plugin manifest files, `export const meta`);
  - reviewers are found by their read-only contract text, and any Bash they have must be limited to read-only checks;
  - one 14-section agent contract list in the registry, used by the validator and the capability audit; the validator's empty pending list is gone.
- **Fixed after the independent review:** `registry route` examples use real intents; fallbacks and testing-qa say to `task submit` before `task complete`; the multi-tenant guidance sets the tenant per transaction (`SET LOCAL`) and rules out table-owner and `BYPASSRLS` roles; hosted Vercel and Supabase changes need explicit `external-write` or `credential-change` approval; the depth checks cover every skill except 8 frozen hand-written ones, so new skills are checked by default; consent follows law or project policy; plugin-authoring names `"dependencies": ["anvilos-core"]`.

## 0.4.0 — Deeper skills and full agent contracts
- **32 routed skills rewritten** from the shared template to a working method. Each non-fallback skill has Purpose, When to use, Method, Decision rules, Checklist, Anti-patterns, Verification and evidence, a worked Example and Handoffs:
  - quality (8): security-engineering, testing-qa, accessibility-audit, regression-analysis, threat-modeling, dependency-supply-chain, release-quality-gates, code-review;
  - engineering (11): requirements-engineering, architecture-planning, api-contract-design, database-engineering, backend-engineering, frontend-engineering, design-system-engineering, fullstack-wiring, form-and-workflow-engineering, data-contract-engineering, application-audit;
  - operations (5), integrations (3) and the `seo` hub;
  - core (4) as concise fallbacks: brainstorming, writing-plans, systematic-debugging, test-driven-development. An installed equivalent (for example superpowers) is still preferred.
- **All 57 agents have full contracts.** The 41 agents that still had the v0.1.0 boilerplate now have Role, Responsibilities, Scope boundaries, Inputs, Outputs, Skills, Tools, Permissions, Dependencies, Quality expectations, Handoff, Completion criteria, Method and Required report. Their existing tool lists were kept: reviewers and auditors are read-only.
- **Enforced by tests:**
  - the validator now requires the contract on every agent (no pending list);
  - `anvilos-tests/skill-depth.test.mjs` checks the section order, the plugin boundary (non-core skills never call the engine directly), `references/` links and handoff names. Its `PENDING` list holds the 58 skills scheduled for 0.4.1 and 0.4.2, and can only shrink;
  - new agent tests: every skill an agent lists exists, and reviewers, auditors and the threat modeller have no Write or Edit.
- **CI on every pull request and push to main** (`.github/workflows/ci.yml`):
  - `npm run validate`, `npm test` (with Python) and `npm run evals` on Linux with Node 20 and 24;
  - native `claude plugin validate` for all 7 plugins;
  - read-only permissions and no secrets.
  - the repository uses SHA-256 object IDs, which `actions/checkout` cannot fetch, so each job checks out with `git init --object-format=sha256` and a per-command token header.

  A test keeps the workflow aligned with the supported Node versions and the Linux-only decision.

## 0.3.1 — Claude Design handoff: deferred review fixes
- **Import:**
  - an unknown `--screens` name is refused before anything is stored;
  - `canvas.json` with a byte-order mark loads, and a malformed one is a clear refusal instead of a stack trace;
  - an unreadable `tokens.json` imports with a "tokens unreadable" warning (inventory and status), and `design tokens` refuses with that reason;
  - the manifest's canvas link must be `https://`.
- **Parser:** markup-looking text inside a screen's `<script>` or `<style>` is no longer parsed as markup, and empty elements such as `<br>` and `<img>` are no longer listed as checklist regions.
- **Snapshot safety:** the 25 MB limit is checked from file sizes before any content is read, and symbolic links and junctions in a snapshot folder are refused.
- **Change tracking:**
  - a change to a screen's size, page/fixed setting or interactive flag on the canvas is a layout change (and a declined one isn't raised again);
  - screen order and title changes are reported for information only;
  - a screen removed and later re-added is followed again, with its artifact restored.

## 0.3.0 — Claude Design → Claude Code handoff
- **`/anvilos-engineering:design-handoff <canvas link> | check`** with the new `claude-design-handoff` skill: snapshot a Claude Design canvas, inventory its screens, convert its tokens, review a component map, record each screen's data needs, create one task per screen, gate on the design, and prove fidelity. `check` detects canvas changes. A manual route covers sessions without the artifacts tools.
- **Engine `design` group** (`lib/design.mjs`): `import`, `inventory`, `tokens --format css|json|tailwind`, `checklist`, `diff`, `accept`, `decline`, `link` and `status`.
  - Snapshots are sha256-verified against a manifest, with safe paths, allowed file types only, and limits of 512 files and 25 MB.
  - Fingerprints are stable across CRLF/LF and attribute order.
  - Changes are sorted as added, removed, layout, style (including token values) or copy.
- **Strict sync:**
  - a changed screen makes the design approval stale;
  - its tasks can't complete until the change is accepted (approved CR, then `design accept`) or declined;
  - declined changes aren't raised again;
  - a fidelity review older than an accepted change no longer counts.
- **Hardened after the whole-branch review:**
  - token output can't carry canvas content as code (Tailwind is pure JSON; unsafe CSS values are refused);
  - a design approval made before the import is stale;
  - `design accept` needs the change request created for that snapshot, and only the latest check;
  - every handed-off screen needs a linked task;
  - declined additions, removals and token values are remembered;
  - shared tasks stay blocked across screens;
  - design-system file changes are tracked;
  - "unverified" is shown wherever it applies;
  - unchanged checks keep no copy.
- **New `design-fidelity` quality gate:** an independent review (`ux-design-reviewer`) of every handed-off screen's tasks, required when a delivery has a canvas. It blocks release until satisfied.
- **Routing intent `design-handoff`.** `/anvilos-core:resume` and `/anvilos-core:status` run or offer the canvas check, and `status --brief` shows a `Design:` line.
- **Tests:**
  - unit and CLI tests on a synthetic canvas fixture;
  - eval scenario 16 (end to end, readiness APPROVED after a canvas change is accepted and re-reviewed);
  - live script 16 (NOT RUN);
  - one local, read-only check against a real canvas, recording counts only.

## 0.2.3 — "use anvilos" entry point and documentation upkeep
- **"use anvilos" works in plain words.** The existing `anvilos-core:anvilos` router now:
  - owns the trigger phrases ("use anvilos", "with anvilos", "run anvilos", "anvilos help", "start anvilos");
  - handles a bare request: `status --brief`, then offers resume for an active delivery or a command menu, and starts nothing until a task is named;
  - sends "use anvilos to <task>" to `delivery-orchestrator`.

  A test fails if the router loses a phrase or if any other skill or command claims one. The new eval scenario 15 covers the engine side, and live script 15 covers the model side; the live script is NOT RUN.
- **Corrected wording:** `recover reconcile` is described as "changes no work state" instead of "read-only", because it appends a `recover.reconciled` history entry.
- **Rule.** Updating the documentation is now part of finishing any change.
  - `ANVILOS-CLAUDE-ADDENDUM.md` gains a "Documentation upkeep" section, which Claude Code loads through `CLAUDE.md`.
  - The new `docs/anvilos/DOCS-MAINTENANCE.md` maps each kind of change to the documents to update.
  - `CONTRIBUTING.md` and a new `.github/pull_request_template.md` carry the same checklist.
- **Generators in the repo.**
  - `npm run docs:catalog` regenerates the usage guide's skill and agent appendix, which now sits between markers.
  - `npm run docs:page` builds the shareable web page into the git-ignored `build/usage-page/`.

  The page builder now renders code blocks inside list items correctly.
- **Drift tests** now cover:
  - the catalog;
  - `COMPONENT-INVENTORY.json` against the plugins on disk;
  - the web page build;
  - the upkeep rule's wiring;
  - the links in `ANVILOS.md`, `CONTRIBUTING.md` and `DOCS-MAINTENANCE.md`.
- **Fixed documentation drift:**
  - `COMPONENT-INVENTORY.json` listed 26 engine modules; there are 29.
  - Plugin READMEs, `ANVILOS.md` and `CONTRIBUTING.md` pointed at `docs/*.md` instead of `docs/anvilos/*.md`.
  - The `ANVILOS.md` layout listed `tests/` instead of `anvilos-tests/` and `evals/`.
  - The `CLI.md` summary now names lifecycle phases and debt markers.

## 0.2.2 — Usage guide, phase tracking, plugin-local debt scan
- **Usage guide** (`docs/anvilos/USAGE-GUIDE.md`):
  - set-up steps;
  - a section for clients and stakeholders;
  - a verified end-to-end walkthrough with real output;
  - an example for every command and native workflow, and per-plugin skills and agents;
  - recipes and troubleshooting;
  - a generated catalog of all 97 skills and 57 agents.

  A test fails if a command, workflow, skill or agent is missing from it.
- **Lifecycle phases now advance.** New commands: `delivery phase <id> --status … [--reason]` and `delivery phases`. Phases also move automatically and forward-only: gate approvals complete earlier phases, a task start opens implementation, readiness moves to QA and release, release approval opens handoff, and completion skips unreached phases with a reason. Previously the phase stayed at "00-intake" for the whole delivery.
- **`/anvilos-core:debt`** runs through the engine (`debt [--out <path>]`), so it works from an installed plugin. `scripts/debt-ledger.mjs` now delegates to the engine.
- **The validator** rejects any repo-root script reference (`node scripts/…`) in plugin skills and commands.
- **Completed and cancelled deliveries** no longer say "continue the current phase".

## 0.2.1 — Review follow-ups (the deferred minor findings from the 0.2.0 review)
- **Freshness is strict:**
  - Build and typecheck evidence is fingerprinted over the whole project, and reviews over the files they covered. If those files change, the build, review and tagged gates become BLOCKED until the work is re-run or re-reviewed.
  - A release approval records a project fingerprint and turns **stale** when files change afterwards. Status, approvals, the board, recovery and the PreToolUse guard all report it.
- **Waivers:** must name a real quality gate, and expire when the scope **or plan** version moves on.
- **Approval checkpoints:** taken under the same lock as the approval, with the path stored on the approval record.
- **`delivery init` and `import-workflow`:** re-check existence under the lock, so two concurrent inits of one id can no longer overwrite each other.
- **Path matching** (ownership, overlap, out-of-scope, fingerprints) ignores case on Windows and macOS.
- **`gitStatus`** uses `-z` (exact non-ASCII paths).
- **The Windows `cmd.exe` path** keeps empty-string arguments.
- **The validator** detects contract headings exactly (trailing spaces allowed; look-alikes such as "## Roles" rejected).

## 0.2.0 — Full Delivery Orchestrator (P0–P2)
- **Delivery engine** in `anvilos-core` (`engine/cli.mjs`, zero dependencies):
  - delivery records (schema v2) and the 10-question Delivery Intelligence Contract
  - classification into 13 delivery paths, with gates scaled by size
  - capability registry and routing
  - task graph with ownership, worktree isolation and autonomy limits
  - requirements traceability, scope baselines and change requests
  - approvals with staleness, operation approvals and waivers
  - evidence capture with redaction, quality gates and release readiness
  - risk register, budgets, read-only recovery, change-impact facts
  - contract reports and the Plan Canvas delivery board
- **Hooks:** SessionStart shows the active delivery; the new PreToolUse Bash guard asks before sensitive operations (it never allows or denies).
- **Skills:**
  - rewritten: `delivery-orchestrator`, `anvilos`, `workflow-resume`, `anvilos-status`, `plan-canvas`
  - new: `change-impact-analysis`, `delivery-retrospective`
- **Commands:**
  - rewired: `delivery`, `plan`, `audit`, `status`, `resume`, `review`, `test`, `security`, `release`
  - new: `/anvilos-core:impact`, `/anvilos-core:improve`
- **Agents:** full contracts and least-privilege tools for the 16 orchestrator-routed agents.
- **Schemas:** `delivery.schema.json`; `anvilos-config.schema.json` (was referenced but missing).
- **Tests:** 216 engine, CLI, hook, skill, agent, command and doc tests, plus 14 orchestration eval scenarios.
- **Fixes:**
  - plugin commands no longer call the repo-root CLI, which isn't shipped with installed plugins
  - reference test path corrected
  - duplicate LICENSE removed
  - `.gitattributes` enforces LF so frontmatter validation works on Windows checkouts
- **Versions** bumped to 0.2.0; the author is set to Justine Acosta.
- **Final-review hardening:**
  - atomic directory lock with bounded wait;
  - deliveryId/folder mismatch refused;
  - task verification locked after start;
  - unfingerprinted evidence counts as stale;
  - broader secret redaction; `.env*` files are never read;
  - more guard patterns, plus a PowerShell guard;
  - empty ownership conflicts with every other writer;
  - negative review verdicts fail the gate;
  - Windows `.cmd` shims (claude, npm) spawn portably in the root CLI.

## 0.1.0 — Initial generated release
- Introduced six core/specialist Claude Code plugins plus an optional domain-packs plugin (seven installable plugins total).
- Added 95 skills across core delivery, engineering, quality, operations, SEO, integrations, and optional domain packs.
- Added hierarchical specialist subagents, namespaced commands, dynamic workflow modules, and portable Markdown playbooks.
- Added safe local CLI utilities for inventory, workflow state, debt scanning, validation, and dry-run plugin installation.
- Added context-only lifecycle hooks and local/offline SEO utilities.
- Added architecture, security, source analysis, installation, and contribution documentation.
