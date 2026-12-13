# Anvilos Settings UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Edit Anvilos project settings and plugin on/off state from inside Claude Code, through a guided command and a panel beside the chat. Both run on one engine command that previews, checks and saves.

**Architecture:** A pure settings library (`engine/lib/settings.mjs`, `engine/lib/claude-settings.mjs`) holds the presets, guardrails, diff, fingerprint and file handling. A new engine group `config` exposes it with preview/apply. `/anvilos-core:settings` (skill plus command) and the new `anvilos-settings` plugin's panel (a function-hooks mod) are thin front ends that only call `config`.

**Tech Stack:** Node ≥ 20 ES modules with zero dependencies, `node:test`, Claude Code function-hook plugin (TSX module, `$.ui`, `$.process`, `$.store`).

**Spec:** `docs/superpowers/specs/2026-12-13-anvilos-settings-ui-design.md`

## Global Constraints

- Branch `feat/settings-ui`; release version **0.7.0** in every version field.
- Engine: zero-dependency Node ≥ 20, deterministic, no network, Windows and Linux. Exit codes `0` ok, `1` usage/IO/schema, `2` rule refusal.
- **Locked gates:** `scope` and `release` stay in every size's gate list the UI saves.
- **Autonomy** 1–4 only (existing `validateConfig`).
- **Unknown keys are kept** with their values unchanged. Files are rewritten as 2-space JSON plus `\n`, keeping key order and appending new keys.
- **Nothing is written without a preview:** `apply` requires `--expect <fingerprint>` from `preview`, and a changed file is refused (`STALE`, exit 2).
- **anvilos-core can't be disabled** through `config plugins` (`CORE_REQUIRED`, exit 2).
- **Plugin boundary:** `anvilos-settings` may call the engine's `config` group only, and no other non-core plugin may call the engine.
- **Out of scope:** editing `sensitiveOperations.extraPatterns` (read-only), changing a running delivery, custom presets, user-level Anvilos defaults.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Commit only the files a task names.

## Review Focus

1. **A hand-broken `.anvilos/config.json`** (invalid JSON): `config show` reports `BAD_CONFIG` with the path, and preview/apply refuse without writing. *(Task 2)*
2. **Files with a UTF-8 BOM or CRLF line endings** (common on Windows) in config.json or a Claude settings file must parse. *(Tasks 1, 3)*
3. **A change that empties a gate list or sets it to `[]`** is refused by the guardrail; removing the `gates.bySize.<size>` key (`null`) is allowed, because the defaults include both locked gates. *(Task 1)*
4. **A Claude settings file with many other keys and no `enabledPlugins`**: a toggle adds `enabledPlugins` and leaves every other key byte-equal after re-serialising. A missing `.claude/` folder is created. *(Task 3)*
5. **A project path with spaces**: the panel runs the engine with an argv array, never a shell string. *(Task 5)*

---

### Task 0: Spike the panel's three risks (throwaway) and checkpoint

**Files:**
- Create (throwaway, not committed): a mod in this session's dev-mods folder, as the `plugin-authoring` skill directs
- Create: `docs/anvilos/specs/spike-settings-panel.md` (findings only)

- [ ] **Step 1:** Load the `plugin-authoring` skill and write a minimal mod `anvilos-settings-spike`. It registers a command (target name `panel`), opens a pane, and on open shows: `$.plugin.root`; the engine `plugins` state; and whether `dependencies: ["anvilos-core"]` in `plugin.json` gives any way to reach anvilos-core's folder.
- [ ] **Step 2:** From the pane, run `node <found core root>/engine/cli.mjs --version` through `$.process.spawn({ argv })` and show the output. Expected: `0.6.0`.
- [ ] **Step 3:** Record in the spike doc:
  - (a) how the panel finds anvilos-core's engine, both installed from the marketplace and run from this repo;
  - (b) the exact slash-command name a mod's `$.command.register` produces;
  - (c) the minimum Claude Code version for function-hook plugins, from the types file header or the reference docs.
- [ ] **Step 4: CHECKPOINT.** If (a) has no reliable answer, stop and ask the user before Task 5 (Tasks 1–4 don't depend on it). If (b) isn't `/anvilos-settings:panel`, tell the user the real name and use it everywhere this plan says `/anvilos-settings:panel`.
- [ ] **Step 5:** Delete the spike mod. Commit only the spike doc: `git commit -m "docs(spike): settings panel risks" -- docs/anvilos/specs/spike-settings-panel.md`

### Task 1: Settings library (presets, guardrails, diff, fingerprint) and token/cost schema

**Files:**
- Create: `plugins/anvilos-core/engine/lib/settings.mjs`
- Modify: `schemas/anvilos-config.schema.json` (`budgets.small|standard|large` gain `estimatedTokens` and `estimatedCostUsd`, `"type": "number", "exclusiveMinimum": 0`)
- Test: `anvilos-tests/engine/settings.test.mjs`

**Interfaces:**
- Consumes: `defaultConfig()` and `loadConfig()` from `engine/lib/store.mjs`; `validateConfig(cfg) -> string[]` and `SIZES` from `engine/lib/schema.mjs`.
- Produces (all exported from `settings.mjs`):
  - `LOCKED_GATES: readonly ['scope','release']`
  - `PRESETS: { balanced: object, lean: object, strict: object }`: partial configs with the values below
  - `readConfigFile(projectDir: string) -> { exists: boolean, text: string, raw: object }`: strips a BOM; `exists:false` gives `text:''`, `raw:{}`; invalid JSON throws `EngineError('BAD_CONFIG', 'config is not valid JSON: <path>', 1)`
  - `applyChange(raw: object, change: object) -> object`: deep merge; arrays replace; a `null` value deletes the key; the input is not mutated
  - `checkGuardrails(cfg: object) -> string[]`: for each `gates.bySize.<size>` present and lacking a locked gate: `gates.bySize.<size>: must include '<gate>'`
  - `diffConfig(before: object, after: object) -> Array<{ path: string, before: unknown, after: unknown }>`: dot-joined leaf paths, arrays compared as leaves, sorted by path; a missing side is `undefined`
  - `fingerprint(text: string, change: object) -> string`: sha256 hex of `text + '\0' + canonicalJson(change)`, with keys sorted recursively
  - `serializeConfig(obj: object) -> string`: `JSON.stringify(obj, null, 2) + '\n'`
  - `effectiveSettings(raw: object) -> { settings: object, sources: Record<string,'file'|'default'>, unknownKeys: string[], warnings: string[] }`: `settings` = `loadConfig`'s merge of the defaults with `raw`; `unknownKeys` = top-level keys not in `defaultConfig()` and not `$schema`; `warnings` = `checkGuardrails(raw)`

Preset values (spec table; Balanced equals `defaultConfig()`):
- `balanced`: gates small `[scope,release]`, standard `[scope,implementation,release]`, large all five; budgets small `{agentDispatches:15}`, standard `{agentDispatches:40}`, large `{agentDispatches:120}`, `retriesPerTask:3`, `parallelWriters:3`; `quality.requireAccessibilityReviewForUiChanges:true`.
- `lean`: gates small `[scope,release]`, standard `[scope,release]`, large all five; budgets small `{agentDispatches:10, estimatedTokens:1500000, estimatedCostUsd:3}`, standard `{30, 6000000, 12}`, large `{60, 15000000, 30}`, `retriesPerTask:2`, `parallelWriters:3`.
- `strict`: gates small `[scope,implementation,release]`, standard `[scope,architecture,implementation,release]`, large all five; budgets small `{agentDispatches:15}`, standard `{40}`, large `{120}`, `retriesPerTask:2`, `parallelWriters:1`; `quality.requireAccessibilityReviewForUiChanges:true`.

- [ ] **Step 1: Write the failing tests** in `settings.test.mjs`:
  - `presets pass validateConfig and checkGuardrails`: for each preset, `validateConfig(p)` is `[]` and `checkGuardrails(p)` is `[]`.
  - `balanced preset equals the engine defaults for the keys it sets`: `PRESETS.balanced.gates` deep-equals `defaultConfig().gates`; `budgets.large.agentDispatches === 120`.
  - `applyChange merges, replaces arrays, deletes on null, keeps unknown keys`: `applyChange({ custom:{a:1}, gates:{bySize:{small:['scope','release']}} }, { gates:{bySize:{small:['scope','design','release']}}, autonomy:2, custom:null })` deep-equals `{ gates:{bySize:{small:['scope','design','release']}}, autonomy:2 }`, and an unrelated key `legacy:{x:1}` passes through unchanged.
  - `checkGuardrails refuses empty and missing locked gates`: `{gates:{bySize:{small:[]}}}` gives two reasons naming `scope` and `release`; `{gates:{bySize:{standard:['scope','implementation']}}}` gives `["gates.bySize.standard: must include 'release'"]`; `{}` gives `[]`.
  - `diffConfig lists leaf changes sorted`: before `{autonomy:3, budgets:{small:{agentDispatches:15}}}`, after `{autonomy:2, budgets:{small:{agentDispatches:15, estimatedCostUsd:3}}}` gives `[{path:'autonomy',before:3,after:2},{path:'budgets.small.estimatedCostUsd',before:undefined,after:3}]`.
  - `fingerprint is stable under key order and changes with the text`: `fingerprint('a',{x:1,y:2}) === fingerprint('a',{y:2,x:1})`; it differs from `fingerprint('b',{x:1,y:2})`.
  - `readConfigFile strips a BOM and accepts CRLF`: a file `'\uFEFF{\r\n  "autonomy": 2\r\n}\r\n'` gives `raw.autonomy === 2`.
  - `token and cost limits validate`: `validateConfig({budgets:{small:{estimatedTokens:0}}})` has one error; `{estimatedCostUsd:3}` has none.
- [ ] **Step 2:** Run `node --test anvilos-tests/engine/settings.test.mjs`. Expected: FAIL, `settings.mjs` not found.
- [ ] **Step 3:** Implement `settings.mjs` with the signatures above, and update the schema JSON.
- [ ] **Step 4:** Run `node --test anvilos-tests/engine/settings.test.mjs`, then `npm run validate`. Expected: all pass; `Anvilos structural validation: PASS`.
- [ ] **Step 5: Commit:** `feat(engine): settings library with presets, guardrails and token/cost limits` — the three files.

### Task 2: Engine `config` command (show, presets, preview, apply) and status warning

**Files:**
- Create: `plugins/anvilos-core/engine/commands/config.mjs`
- Modify: `plugins/anvilos-core/engine/cli.mjs` (`COMMANDS.config`, help text line)
- Modify: `plugins/anvilos-core/engine/commands/delivery.mjs` (`statusView` adds `configWarnings: string[]`; `briefStatus` prints `Config: <n> warning(s): …` when non-empty)
- Test: `anvilos-tests/engine/cli-config.test.mjs`

**Interfaces:**
- Consumes: Task 1's exports; `print`, `optFlag`, `readJsonInput`, `requireFlag` from `commands/_shared.mjs`; `refuse` and `EngineError` from `lib/errors.mjs`.
- Produces (CLI; `--json` output shapes the panel relies on):
  - `config show --json` → `{ exists, settings, sources, unknownKeys, warnings }`; a broken file gives exit 1 with `BAD_CONFIG` and the path
  - `config presets --json` → `{ presets: { balanced, lean, strict } }`
  - `config preview (--input <file|-> | --preset <name>) --json` → ok: `{ ok:true, changes: Diff[], fingerprint, result }`, exit 0; refused: `{ ok:false, code:'GUARDRAIL'|'INVALID', reasons:string[] }` on stdout, exit 2. `INVALID` = `validateConfig(result)` errors.
  - `config apply (--input … | --preset …) --expect <fp> --json` → `{ ok:true, written:'.anvilos/config.json', changes }`; a changed file gives `{ ok:false, code:'STALE', reasons:['the file changed since the preview; review again'] }`, exit 2; no changes gives `{ ok:true, written:null, changes:[] }` and writes nothing
  - Human output (no `--json`): one line per change, `path: before → after`, and refusals as `Anvilos: <reason>` lines with the same exit codes
  - `--input` and `--preset` together, or neither, gives exit 1 `USAGE`; an unknown preset gives exit 1 `USAGE` listing the names

- [ ] **Step 1: Write the failing tests** (via `runEngine` from `anvilos-tests/helpers/fixture.mjs`, in a `makeDir()` project):
  - `show with no file reports defaults`: `exists:false`, `settings.autonomy === 3`, `sources.autonomy === 'default'`.
  - `show reports unknown keys and guardrail warnings`: config `{legacy:1, gates:{bySize:{small:['scope']}}}` gives `unknownKeys` `['legacy']` and one warning.
  - `show on invalid JSON exits 1 naming the file`: stderr includes `config.json`.
  - `preview writes nothing and returns a fingerprint`: `--preset lean`; the file is still absent; `changes` includes `budgets.small.estimatedCostUsd`.
  - `apply with the preview fingerprint writes 2-space JSON and keeps unknown keys`: start from `{legacy:{x:1}}`; after apply, the file text ends with `\n`, `legacy` is unchanged and `budgets.standard.estimatedTokens === 6000000`.
  - `apply refuses a stale fingerprint`: change the file between preview and apply; exit 2, `code:'STALE'`, file unchanged.
  - `preview refuses removing a locked gate`: input `{gates:{bySize:{small:['design']}}}`; exit 2, `code:'GUARDRAIL'`.
  - `old config dropping release blocks unrelated saves`: config `{gates:{bySize:{small:['scope']}}}`, input `{autonomy:2}`; exit 2, `GUARDRAIL`.
  - `preview refuses autonomy 5`: exit 2, `code:'INVALID'`.
  - `apply refuses invalid JSON config without writing`: exit 1, file text unchanged.
  - `status shows configWarnings` with an active delivery made by `delivery init` and a config dropping `release`.
- [ ] **Step 2:** Run `node --test anvilos-tests/engine/cli-config.test.mjs`. Expected: FAIL, `unknown command 'config'`.
- [ ] **Step 3:** Implement `config.mjs` (`export default async function run(args, ctx)`, dispatching on `args[0]`), register it in `cli.mjs`, and add the status warning.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5: Commit:** `feat(engine): config command with preview-then-save`.

### Task 3: Plugin on/off in Claude Code settings (`config plugins`)

**Files:**
- Create: `plugins/anvilos-core/engine/lib/claude-settings.mjs`
- Create: `plugins/anvilos-core/engine/data/plugins.json` (`{ "$comment": "...", "plugins": [the 7 plugin names, including "anvilos-settings"] }`)
- Modify: `plugins/anvilos-core/engine/commands/config.mjs` (the `plugins` subcommand)
- Test: `anvilos-tests/engine/cli-config-plugins.test.mjs`

**Interfaces:**
- Produces (`claude-settings.mjs`):
  - `SCOPES = ['local','project','user']` (narrowest first)
  - `settingsPath(scope, projectDir, env = process.env) -> string`: local `.claude/settings.local.json`; project `.claude/settings.json`; user `<env.CLAUDE_CONFIG_DIR || os.homedir()/.claude>/settings.json`
  - `readSettingsFile(file) -> { exists, text, raw }`: strips a BOM; invalid JSON throws `EngineError('BAD_SETTINGS', 'not valid JSON: <file>', 1)`
  - `readPluginStates(projectDir, env, names: string[]) -> { plugins: Array<{ name, local: boolean|null, project: boolean|null, user: boolean|null, effective: boolean }>, installScope: 'local'|'project'|'user'|null }`: keys are `<name>@anvilos` in `enabledPlugins`; `effective` comes from the narrowest scope with a value, else `false`; `installScope` is the narrowest scope where `anvilos-core@anvilos` is `true`
  - `applyPluginChange(raw, { enable: string[], disable: string[] }) -> object`: sets `enabledPlugins["<name>@anvilos"]`; every other key is kept
- Produces (CLI):
  - `config plugins --json` → `readPluginStates` output
  - `config plugins preview --enable a,b --disable c [--scope s] --json` → `{ ok:true, scope, file, changes, fingerprint }`, where `--scope` defaults to `installScope`, else `project`
  - `config plugins apply … --expect <fp> --json` → `{ ok:true, scope, file, changes, reload:'/reload-plugins' }`
  - Refusals: disabling `anvilos-core` gives exit 2 `CORE_REQUIRED`; an unknown name or scope gives exit 1 `USAGE`; a stale file gives exit 2 `STALE`

- [ ] **Step 1: Write the failing tests** (set `env.CLAUDE_CONFIG_DIR` to a temp folder through `runEngine`'s `env`):
  - `plugins.json lists exactly the plugins/ folders`: compare with `readdirSync('plugins')`.
  - `states read all three scopes and pick the narrowest`: project `{enabledPlugins:{'anvilos-seo@anvilos':true}}` and local `{…:false}` give `effective:false`, `project:true`, `local:false`.
  - `installScope is where core is on`: core `true` in user only gives `'user'`.
  - `apply keeps every other settings key and creates .claude/`: no `.claude/` folder; then a user settings file with `{model:'x', permissions:{allow:['Bash(ls)']}}` keeps both keys after enabling `anvilos-seo`.
  - `settings file with BOM and CRLF parses`.
  - `disabling anvilos-core is refused`: exit 2, `CORE_REQUIRED`, files unchanged.
  - `stale settings file is refused`: exit 2, `STALE`.
- [ ] **Step 2:** Run `node --test anvilos-tests/engine/cli-config-plugins.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement the library, the data file and the subcommand.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5: Commit:** `feat(engine): config plugins toggles for project, local and user scopes`.

### Task 4: Guided command `/anvilos-core:settings` and core skill

**Files:**
- Create: `plugins/anvilos-core/commands/settings.md` (frontmatter `description`, `argument-hint: "[section | preset <name>]"`; body: load the `anvilos-settings` skill for `$ARGUMENTS`)
- Create: `plugins/anvilos-core/skills/anvilos-settings/SKILL.md`
- Modify: `anvilos-tests/skill-depth.test.mjs` (add `config` to `ENGINE_GROUPS`)
- Test: the existing `anvilos-tests/commands.test.mjs`, `skills.test.mjs` and `skill-depth.test.mjs` cover the structure; add `anvilos-tests/settings-skill.test.mjs`

**Interfaces:**
- Consumes: Task 2 and Task 3 CLI shapes, through `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" config …`.

The skill follows the section order `skill-depth.test.mjs` enforces for core skills. Its method is the spec's six steps:
1. Run `config show --json` and summarise.
2. If `config plugins --json` shows `anvilos-settings` effective, offer "open the panel instead" (`/anvilos-settings:panel`).
3. Ask which sections to change, multi-select: Preset, General, Gates, Budgets, Plugins. Guarded commands are read-only.
4. Ask each setting through selection menus with the recommended value first; never offer removing scope or release.
5. Run `config preview`, show old → new, then Save / Edit / Cancel; on Save, `config apply --expect <fingerprint>`.
6. Explain refusals in plain words and return to the edit step. After a plugin toggle, tell the user to run `/reload-plugins`.

- [ ] **Step 1: Write the failing test** `settings-skill.test.mjs`:
  - the skill text contains `config preview` and `--expect`;
  - it states scope and release can't be removed;
  - it mentions `/reload-plugins`;
  - it never contains `extraPatterns` edits beyond "read-only";
  - `commands/settings.md` names the `anvilos-settings` skill.
- [ ] **Step 2:** Run `node --test anvilos-tests/settings-skill.test.mjs`. Expected: FAIL, files missing.
- [ ] **Step 3:** Write the command and the skill.
- [ ] **Step 4:** Run `npm test` and `npm run validate`. Expected: all pass, PASS.
- [ ] **Step 5: Commit:** `feat(core): /anvilos-core:settings guided command`.

### Task 5: `anvilos-settings` plugin with the panel

**Files:**
- Create: `plugins/anvilos-settings/.claude-plugin/plugin.json` (name `anvilos-settings`, version `0.7.0`, author and license as the other plugins, plus `dependencies` if Task 0 found it useful)
- Create: `plugins/anvilos-settings/hooks/hooks.json` → `{ "modules": ["./register.tsx"] }`
- Create: `plugins/anvilos-settings/hooks/model.mjs` (pure panel state)
- Create: `plugins/anvilos-settings/hooks/engine-client.mjs` (argv building, result parsing)
- Create: `plugins/anvilos-settings/hooks/register.tsx` (command, pane, tabs, toast; drawing only)
- Create: `plugins/anvilos-settings/README.md`
- Modify: `.claude-plugin/marketplace.json` (entry), `scripts/build-usage-catalog.mjs` (`PLUGINS` list), `scripts/validate-ecosystem.mjs` (only if it rejects a modules-only `hooks.json` or `.tsx`)
- Modify: `anvilos-tests/skill-depth.test.mjs`, or create `anvilos-tests/plugin-boundary.test.mjs`
- Test: `anvilos-tests/settings-panel.test.mjs`

**Interfaces:**
- Consumes: Task 2 and Task 3 `--json` shapes; Task 0's method for finding the core root.
- Produces:
  - `model.mjs`:
    - `TABS = ['Preset','General','Gates','Budgets','Plugins']`
    - `createModel({ show, presets, plugins }) -> Model`
    - `setValue(model, path: string, value) -> Model` (no mutation)
    - `choosePreset(model, name) -> Model`
    - `isLocked(gate: string) -> boolean` (`scope`, `release`)
    - `pendingConfigChange(model) -> object` (Task 1 change shape)
    - `pendingPluginChange(model) -> { scope, enable: string[], disable: string[] } | null`
    - `pendingCount(model) -> number`
  - `engine-client.mjs`:
    - `engineArgv(coreRoot: string, args: string[]) -> string[]` (`['node', '<coreRoot>/engine/cli.mjs', ...args, '--json']`)
    - `parseEngineResult(stdout: string, stderr: string, exitCode: number) -> { ok: boolean, data?: object, code?: string, reasons?: string[] }`; when stdout isn't JSON, `reasons` is the stderr lines without the `Anvilos: ` prefix
  - `register.tsx`:
    - registers the command found in Task 0 (target `/anvilos-settings:panel`);
    - opens a pane `{ id:'anvilos-settings', title:'Anvilos settings - <projectId or folder name>' }` with the tabs, inline errors and footer `N pending changes · Preview · Cancel`; Preview shows old → new with Save and Back;
    - Save runs `apply --expect` and re-reads; `STALE` shows "the file changed since you opened it; review again";
    - on `session.start`, when `.anvilos/config.json` is missing and `$.store` has no `hinted:<projectDir>`, toasts `Anvilos settings: run /anvilos-settings:panel` and records the key.

- [ ] **Step 1: Write the failing tests** in `settings-panel.test.mjs` (node, against the `.mjs` files):
  - `createModel then setValue counts pending`: `setValue(m,'autonomy',2)` gives `pendingCount === 1` and `pendingConfigChange` `{autonomy:2}`.
  - `choosePreset('lean') yields the lean values`.
  - `locked gates can't be toggled off`: `setValue(m,'gates.bySize.small', ['design'])` keeps `scope` and `release` in the pending change.
  - `plugin toggle defaults to installScope`.
  - `engineArgv keeps a path with spaces as one element`: the core root `C:/My Apps/core` appears as a single argv entry.
  - `parseEngineResult reads refusals`: stdout `{"ok":false,"code":"STALE","reasons":["x"]}` with exit 2 gives `code:'STALE'`; non-JSON stderr `Anvilos: bad` gives `reasons:['bad']`.
  - **Boundary:** every file under `plugins/anvilos-settings/` references only the `config` engine group (no `engine/cli.mjs` followed by any other group from `ENGINE_GROUPS`), and every other non-core plugin's files reference none.
- [ ] **Step 2:** Run `node --test anvilos-tests/settings-panel.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement `model.mjs` and `engine-client.mjs`, then `register.tsx`, the manifest, the README, the marketplace entry and the catalog list.
- [ ] **Step 4:** Run `npm test` and `npm run validate`. Expected: all pass. Then load the plugin in a live session (dev-mods or `--plugin-dir plugins/anvilos-settings`), run `claude plugin validate plugins/anvilos-settings`, and if the CLI is present, `claude plugin test`. Open the panel, change autonomy, Preview, Save, and confirm the file changed. Record what ran and what couldn't run.
- [ ] **Step 5: Commit:** `feat(settings): anvilos-settings plugin with settings panel`.

### Task 6: Release 0.7.0 and documentation

**Files (per `docs/anvilos/DOCS-MAINTENANCE.md`):**
- Version fields: `package.json`, every `plugins/*/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, and the README badge
- `README.md`, `ANVILOS.md`, `plugins/anvilos-core/README.md`
- `docs/anvilos/USAGE-GUIDE.md`:
  - §2.4: the settings UI and the token/cost keys;
  - command table: `/anvilos-core:settings` and `/anvilos-settings:panel`;
  - remove the stale line 831 "Real token or cost metering is roadmap P4";
  - catalog via `npm run docs:catalog`
- `docs/anvilos/CHANGELOG.md` (0.7.0), `VALIDATION-REPORT.md`
- `docs/anvilos/CLI.md` (`config`), `COMPONENT-INVENTORY.json`, `CAPABILITY-AUDIT.md` (`registry audit --out docs/anvilos/CAPABILITY-AUDIT.md`)
- `ORCHESTRATOR.md` and `SECURITY-MODEL.md` (the boundary exception), `INSTALLATION.md`, `INSTALLATION-WINDOWS.md` (seven plugins, panel minimum version from Task 0)

- [ ] **Step 1:** Update every file above. Regenerate the catalog and the audit.
- [ ] **Step 2:** Run `npm run validate`, `npm test` and `npm run evals`. Expected: all pass, including the docs drift tests.
- [ ] **Step 3:** Run `npm run docs:page` to rebuild the web page locally. **Ask the user** before republishing it to the existing slug; never create a second artifact.
- [ ] **Step 4: Commit:** `release: 0.7.0 settings UI`. Report which docs were updated, which were checked and unchanged, and which were skipped and why.
