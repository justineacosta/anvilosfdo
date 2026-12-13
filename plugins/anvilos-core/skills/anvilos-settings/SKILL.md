---
name: anvilos-settings
description: >-
  Walks the user through Anvilos settings with selection menus: presets, autonomy, gates per job size, budgets (token
  and cost limits too) and which Anvilos plugins are on. Previews the change and saves only after the user confirms. Use
  for /anvilos-core:settings.
---

# Anvilos Settings

## Purpose
Let the user set up `.anvilos/config.json` and turn Anvilos plugins on or off without learning the schema. Every change goes through the engine's `config` command, which checks it, shows old → new and writes only with the fingerprint from the preview.

## When to use
- `/anvilos-core:settings`, with an optional section (`preset`, `general`, `gates`, `budgets`, `plugins`) or `preset <name>`.
- "Set up Anvilos", "make Anvilos leaner/stricter", "turn off the SEO plugin", "add a cost limit".
- Not for changing a delivery that is already running: settings are project defaults, read when a delivery starts.

## Method
Engine: `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs"`.
1. **Show where things stand.** Run `config show --json` and summarise in a few lines: autonomy, gates per size, budgets, the accessibility rule, unknown keys kept as they are, and any warnings. `invalid` lists schema errors: say delivery commands refuse the config until they are fixed, and offer to fix them first. A `BAD_CONFIG` error means the file is not valid JSON: say so, name the file, and stop; never overwrite it.
2. **Offer the panel.** Run `config plugins --json`. If `anvilos-settings` is `effective: true`, offer "open the panel instead" (`/anvilos-settings:panel`) before going on.
3. **Ask what to change.** One multi-select question: Preset, General, Gates, Budgets, Plugins. If the command named a section or preset, start there.
4. **Ask each setting with selection menus,** recommended value first, current value marked:
   - **Preset:** Balanced (today's defaults), Lean, Strict, from `config presets --json`; say what each changes.
   - **General:** autonomy 1–4 (3 recommended), project ID, capability preference order, accessibility review for UI changes. `sensitiveOperations.extraPatterns` is read-only here: show it, and say it is edited by hand.
   - **Gates:** per size, add or remove architecture, design and implementation. Scope and release are always on; never offer removing them.
   - **Budgets:** per size, agent dispatches, token limit (`estimatedTokens`) and cost limit (`estimatedCostUsd`, API list-price equivalent); retries per task; parallel writers.
   - **Plugins:** each Anvilos plugin on or off, with the scope (default: `installScope`; local, project or user) and the file it will edit. anvilos-core can't be turned off.
5. **Preview.** Build one change object (only the keys being changed; `null` removes a key) and run `config preview --input - --json` with it on stdin, or `config preview --preset <name> --json`. For plugins run `config plugins preview --enable … --disable … --scope <s> --json`. Show every `path: before → after` and any `warnings` (a narrower scope overrides the change, so it would not take effect; offer that scope instead), then ask Save / Edit / Cancel.
6. **Save on the user's word only.** Run the same command as `apply` with `--expect <fingerprint>` from the preview. Report what was written. After a plugin change, tell the user to run `/reload-plugins`.
7. **Refusals** (exit 2): explain in plain words and go back to step 4. `GUARDRAIL`: a size's gates must keep scope and release; `INVALID`: the value is outside the schema; `STALE`: the file changed since the preview, so show the new state and preview again; `CORE_REQUIRED`: anvilos-core stays on.

## Decision rules
- **Preview, then save:** never run `apply` without a preview the user has seen in this conversation, and never reuse a fingerprint after any edit.
- **The engine decides validity:** don't pre-filter values the engine would accept, and don't work around a refusal.
- **Unknown keys stay:** never remove keys you don't recognise; the engine keeps them.
- **An old config that drops scope or release** can't be saved until those gates are restored: offer to restore them first.
- **Saving changes project defaults only;** an active delivery keeps the limits it started with.

## Checklist
- [ ] Current settings and warnings shown.
- [ ] Panel offered when `anvilos-settings` is on.
- [ ] Each changed setting asked through a menu, recommended value first.
- [ ] Preview shown with every old → new line.
- [ ] Saved only after the user's Save, with `--expect`.
- [ ] `/reload-plugins` mentioned after plugin changes.

## Anti-patterns
- **Editing `.anvilos/config.json` or a Claude settings file directly** instead of `config apply`.
- **Asking setting by setting in plain text** instead of selection menus.
- **Offering to remove scope or release,** or to set autonomy 5.
- **Treating a preset as saved** before the user confirms the preview.

## Verification and evidence
- After saving, run `config show --json` again and confirm the new values; for plugins, `config plugins --json`.
- Quote the engine's `written` path and change list in the reply; report refusals with their code.

## Example
User: `/anvilos-core:settings preset lean`. Claude runs `config show --json` (no file yet, defaults), then `config preview --preset lean --json` and shows `budgets.small.agentDispatches: 15 → 10`, `budgets.small.estimatedCostUsd: (none) → 3`, `gates.bySize.standard: ["scope","implementation","release"] → ["scope","release"]` and the rest. The user picks Save; Claude runs `config apply --preset lean --expect <fingerprint> --json` and reports `.anvilos/config.json` saved with 11 changes.

## Handoffs
- Where a delivery stands, including config warnings → `anvilos-core:anvilos-status`.
- Starting work with the new settings → `anvilos-core:delivery-orchestrator`.
