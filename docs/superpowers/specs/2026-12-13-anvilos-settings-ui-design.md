# Anvilos Settings UI: Design

**Status:** approved by the user · **Date:** 2026-12-13 · **Target version:** 0.7.0

## Intent and why

Today a project's Anvilos settings live in an optional `.anvilos/config.json` written by hand from the usage guide (§2.4) and `schemas/anvilos-config.schema.json`. Plugins are turned on and off with the installer or `claude plugin` commands. New users have to learn the schema before they get sensible settings. This feature gives them a settings UI inside Claude Code, in two front ends over one engine command:

- **a guided command**, `/anvilos-core:settings`, that walks through the settings with selection menus and works everywhere Anvilos works;
- **a settings panel beside the chat**, `/anvilos-settings:panel`, shipped as a new `anvilos-settings` plugin, for Claude Code builds that support panes (terminal, VS Code, desktop).

## Goals (all chosen by the user)

1. Edit every key of `.anvilos/config.json`: autonomy, gates per size, budgets, quality, capability preference, project ID.
2. Add the token and cost budget limits (`estimatedTokens`, `estimatedCostUsd` per size) to the schema and docs; the engine already enforces them (`engine/lib/budget.mjs` `checkLimits`).
3. Turn individual Anvilos plugins on or off, in the project, local or user Claude Code settings.
4. Offer three presets: Lean, Balanced and Strict.
5. Preview, then save: nothing is written until the user has seen the exact change and pressed Save (panel) or confirmed (command).

## Non-goals (out of scope for 0.7.0, chosen by the user)

- Editing `sensitiveOperations.extraPatterns`: shown read-only, edited by hand.
- Changing a delivery that is already running: the UI edits project defaults only.
- Custom saved presets.
- User-level Anvilos defaults (`~/.anvilos`); the engine doesn't read one.

## Anti-goals (failure even if it works)

- A setting that removes the scope or release approval, or otherwise relaxes approvals.
- Losing a setting the UI doesn't recognise, or overwriting a file the user changed since the preview.
- The panel and the command disagreeing about what is valid.

## Guardrails (all chosen by the user)

- **Scope and release gates stay on** for every job size. The UI can add or remove architecture, design and implementation only.
- **Autonomy 1 to 4**, as the schema allows today.
- **The engine checks every save.** Both front ends call one engine command. Neither writes files itself.
- **Unknown keys are kept**, including v0.1.0 keys and custom ones, with their values unchanged.
- **anvilos-core can't be turned off from the UI**, because every other plugin needs it. *(Builder's call, accepted by the user.)*

## Constraints

- The engine stays zero-dependency Node ≥ 20, deterministic, no network; Windows and Linux.
- Repo rules hold: never overwrite user or project configuration without confirmation; discover capabilities before using them.
- **Plugin boundary exception (decided by the user):** non-core plugins never call the engine, *except* `anvilos-settings`, which may call only the engine's `config` command group. A test enforces the limit and the docs (ORCHESTRATOR, SECURITY-MODEL) record it.
- The panel needs a Claude Code build with function-hook plugins (panes). Older builds and surfaces without panes fall back to the guided command.

## Approaches

1. **Engine `config` command plus two thin front ends (chosen).** The validation, guardrails, presets and writes live in one deterministic place, so the panel and the command always agree.
2. **Panel writes the file itself, with its own validation.** Rejected: it would duplicate the validator and break "the engine checks every save".
3. **Command only opens the panel.** Rejected: users on older Claude Code would have no settings UI.

For the panel's saves, the user picked a **narrow, tested exception** to the plugin boundary. The other options were having the panel ask Claude to save (slower, costs tokens, depends on the model) or moving the panel into core (reverses the packaging choice).

## The engine command: `config`

A new group in `plugins/anvilos-core/engine/cli.mjs` (`commands/config.mjs`). Everything takes `--json` for the panel. Exit codes follow the engine: `0` ok, `1` usage, `2` rule refusal.

| Subcommand | Does |
| --- | --- |
| `config show [--json]` | Effective settings: each key's value and whether it comes from the file or a default; unknown keys listed; warnings (below) |
| `config presets [--json]` | Lean, Balanced and Strict with their values |
| `config preview (--input - \| --preset <name>) [--json]` | Applies the change in memory, validates it and checks the guardrails, then prints old → new per key and a `fingerprint`. Writes nothing; exit 2 with reasons when refused |
| `config apply (--input - \| --preset <name>) --expect <fingerprint>` | Writes `.anvilos/config.json` only if the file still matches the preview (the fingerprint covers the current file and the change). A stale preview is refused with exit 2 |
| `config plugins [--json]` | Each Anvilos plugin's enabled state in project, local and user settings, read-only |
| `config plugins preview\|apply --enable a,b --disable c --scope project\|local\|user [--expect <fp>]` | Same preview/apply rules for plugin toggles; refuses disabling anvilos-core |

- **Input** is a JSON object of the keys to change (deep-merged; `null` removes a key). Preset application is the same merge with the preset's values.
- **Writing:** the file is rewritten as 2-space JSON with a trailing newline. Key order is kept, new keys are appended, and unknown keys are carried unchanged. Missing `.anvilos/` is created.
- **Install scope** (the default scope for toggles) is the scope where anvilos-core is enabled; if it is enabled in several, the narrowest wins (local, then project, then user). After a plugin toggle is saved, both front ends tell the user to run `/reload-plugins`.
- **Plugin toggles** reuse the installer's existing method in `scripts/anvilos.mjs install` (builder to confirm whether that is `claude plugin` commands or a settings edit) and preserve every other setting in the target file.
- **Hand-edited configs that drop scope or release** still load (no breaking change in a minor release). `config show` and `/anvilos-core:status` warn about them, and the UI refuses to save a change that keeps them dropped until they are restored. *(Builder's call, accepted by the user.)*
- **Schema:** `budgets.<size>` gains `estimatedTokens` and `estimatedCostUsd` (numbers > 0); `engine/lib/schema.mjs` `validateConfig` checks them.

## Presets (values chosen by the user as a starting point)

| | Balanced (today's defaults) | Lean | Strict |
| --- | --- | --- | --- |
| Gates small | scope, release | scope, release | scope, implementation, release |
| Gates standard | scope, implementation, release | scope, release | scope, architecture, implementation, release |
| Gates large | all five | all five | all five |
| Dispatches small / standard / large | 15 / 40 / (default 40) | 10 / 30 / 60 | 15 / 40 / (default 40) |
| Token cap small / standard / large | none | 1.5M / 6M / 15M | none |
| Cost cap small / standard / large | none | $3 / $12 / $30 | none |
| Retries per task | 3 | 2 | 2 |
| Parallel writers | 3 | 3 | 1 |
| Accessibility review for UI changes | unchanged | unchanged | on |

A preset writes explicit values for the keys it covers and leaves all other keys alone. Picking one in either front end shows the preview before anything is saved.

## Front end 1: `/anvilos-core:settings [section | preset <name>]`

A command plus a new core skill (`anvilos-settings`), following the skill-depth section order.

1. Runs `config show` and summarises the current settings in a few lines.
2. If the `anvilos-settings` plugin is enabled, offers "open the panel instead" (the user's choice: the command can open the panel).
3. Asks which sections to change (multi-select): Preset, General, Gates, Budgets, Plugins. Guarded commands are shown read-only.
4. Walks each chosen section with selection menus, recommended value first.
5. Runs `config preview`, shows old → new, and asks Save / Edit / Cancel. On Save it runs `config apply --expect <fingerprint>`.
6. A refusal (guardrail, validation, stale file) is explained in plain words, then the flow returns to the edit step.

## Front end 2: the `anvilos-settings` plugin and `/anvilos-settings:panel`

A seventh plugin in the Anvilos marketplace, installed by `--plugins all`, with a function-hooks module (`hooks/hooks.json` → `modules`).

- **Opening:** only on the command, at any terminal width (a requested pane is always placed).
- **One-time hint:** in a project with no `.anvilos/config.json`, the first session shows a toast naming `/anvilos-settings:panel`, at most once per project (remembered in `$.store`).
- **Layout: tabs** — Preset · General · Gates · Budgets · Plugins.
  - General holds autonomy, project ID, capability preference, the accessibility rule, and guarded commands read-only.
  - Gates shows scope and release locked on for each size.
  - Plugins shows each plugin with a scope picker, defaulting to the scope Anvilos was installed with.
- **Footer:** "N pending changes · Preview · Cancel". Preview shows old → new with Save and Back. Errors and refusals appear inline in the tab they concern.
- **Data:** every read, preview and save is `node <anvilos-core>/engine/cli.mjs config … --json`, run through `$.process`. The panel re-reads on open and before each preview, and a save that hits a stale file shows "the file changed since you opened it; review again".

```text
+ Anvilos settings - my-shop -------------+
| [Preset] General  Gates  Budgets  Plugins|
|------------------------------------------|
| Preset: ( ) Lean  (*) Balanced  ( ) Strict|
| Autonomy:  1  2  [3]  4                   |
|                                          |
| 2 pending changes   [Preview] [Cancel]   |
+------------------------------------------+
```

## Risks to settle first (builder spike, throwaway)

1. **Finding anvilos-core's engine from the panel.** Installed plugins live in separate folders. Try, in order: what `dependencies` on anvilos-core in the panel's `plugin.json` exposes; the engine's `plugins` state; the installed-plugin folder layout. If none is reliable, come back to the user before building the panel.
2. **The panel's command name.** Confirm a mod's `$.command.register` gives `/anvilos-settings:panel`, not a bare `/panel`.
3. **The minimum Claude Code build** for function-hook plugins, to state in the docs and the fallback message.

## Testing

- Engine (`node:test`, in `anvilos-tests/`): show/presets/preview/apply; guardrail refusals; unknown keys kept; stale fingerprint refused; token and cost keys validated; plugin toggles in each scope; anvilos-core disable refused; Windows paths.
- Boundary: extend the plugin-boundary test so `anvilos-settings` may reference only the `config` group and every other non-core plugin still none.
- Panel: `claude plugin validate` and `claude plugin test` on `plugins/anvilos-settings` when the Claude CLI is available. Cover the tabs, the pending count, the preview, a refusal and a stale save.
- `npm run validate` accepts the new plugin (hooks modules, `.tsx`) and its count; `npm test` and `npm run evals` stay green.

## Release and docs (0.7.0)

Every version field to 0.7.0. Then work through the DOCS-MAINTENANCE matrix:

- README, ANVILOS.md, the new plugin's README;
- USAGE-GUIDE (§2.4 settings, the new commands and plugin, and the stale "metering is roadmap P4" line), with the catalog regenerated;
- CHANGELOG, VALIDATION-REPORT;
- CLI.md (`config`), CAPABILITY-AUDIT (regenerated), COMPONENT-INVENTORY, ORCHESTRATOR and SECURITY-MODEL (boundary exception), INSTALLATION docs.

Republishing the usage-guide web page needs the user's confirmation at the time.

## Left to the builder

File layout inside the new plugin; the skill's wording; the panel's exact widgets per surface; the fingerprint algorithm (a hash of the file bytes plus the canonical change); test fixture shapes.
