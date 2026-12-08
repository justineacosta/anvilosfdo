---
name: plugin-authoring
description: >-
  Builds or changes an Anvilos plugin and its marketplace entry: the .claude-plugin/plugin.json manifest, folder
  layout for skills, agents, commands, workflows and hooks, the marketplace listing, version fields kept in step,
  and validation with the repo validator and claude plugin validate. Use when creating or revising a plugin.
---

# Plugin Authoring

## Purpose
Ship a plugin that installs cleanly, loads every component, and stays self-contained, so it works from the marketplace exactly as it does in the repository.

## When to use
- Creating a new Anvilos plugin, or moving components between plugins.
- Changing a plugin's manifest, hooks or marketplace entry.
- Bumping versions for a release.
- Not for writing individual skills or agents: use `anvilos-core:skill-authoring` or `anvilos-core:agent-authoring`.

## Method
1. **Decide the boundary:** a plugin groups capabilities a user would install together (core, engineering, quality, …). Core owns the engine; other plugins depend on core through skills, not file paths.
2. **Create the layout:** `plugins/<name>/.claude-plugin/plugin.json`, plus `skills/<skill>/SKILL.md`, `agents/<agent>.md`, `commands/<command>.md`, `workflows/<workflow>.js` and `hooks/hooks.json` as needed, and a plugin `README.md`.
3. **Write the manifest:** `name`, `version`, `description`, `author` and license fields consistent with the other plugins, plus `"dependencies": ["anvilos-core"]` for every non-core plugin (so core is installed with it) and component paths such as `"workflows": "./workflows/"` where the plugin has them. Marketplace entries carry `description` and `strict` like the existing ones.
4. **List it in the marketplace:** add an entry to `.claude-plugin/marketplace.json` with `name` and a `source` path inside the repository.
5. **Keep plugins self-contained:** no calls to scripts that live at the repository root (they are not shipped with installed plugins), and engine calls only from core as `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs"`.
6. **Keep hooks light:** fast, read-only context or guard checks; never network calls or writes outside the project.
7. **Keep versions in step:** every plugin manifest, the marketplace metadata, `package.json`, `ANVILOS-PACKAGE-REFERENCE.json`, the docs test and the version mentions in the docs.
8. **Validate** with the repo validator, the tests and `claude plugin validate` for each plugin, then update the docs listed in `docs/anvilos/DOCS-MAINTENANCE.md`.

## Decision rules
- **Never overwrite a user's settings, hooks, MCP configuration or plugin registrations** automatically.
- **A component lives in exactly one plugin;** duplicated names across plugins cause routing ambiguity.
- **`${CLAUDE_PLUGIN_ROOT}` points at the current plugin,** so only core may reference the engine through it.
- **Hooks that block or ask** must explain why in their message and be covered by tests.
- **Version bumps are release work:** all fields together, never one at a time.

## Checklist
- [ ] Layout and manifest in place; the plugin README written.
- [ ] Marketplace entry added with an in-repo source.
- [ ] No repo-root script references; engine calls only from core.
- [ ] Hooks are light and tested.
- [ ] All version fields agree.
- [ ] `npm run validate`, `npm test` and `claude plugin validate` pass.
- [ ] Docs updated per DOCS-MAINTENANCE.

## Anti-patterns
- **A plugin that only works from the repository root.**
- **Copying the engine** into another plugin.
- **Hooks that call the network** or take seconds to run.
- **Bumping one manifest's version** and forgetting the rest.
- **Registering plugins in the user's settings** without asking.

## Verification and evidence
- Run `npm run validate`, `npm test` and `claude plugin validate plugins/<name>`; inside a delivery, record them with `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" evidence run --task <id> --kind command -- claude plugin validate plugins/<name>`.
- If the Claude CLI isn't available, say so; don't claim native validation from the repo validator alone.
- Smoke-install into a throwaway project when the install path changes.

## Example
Adding `anvilos-data`: `plugins/anvilos-data/.claude-plugin/plugin.json` with the shared author and the current version, two skills and one agent, and a marketplace entry with source `./plugins/anvilos-data`. One skill first referenced `engine/cli.mjs`; the validator failed, and the skill was changed to delegate via `anvilos-core:delivery-orchestrator`. All version fields and the docs test were updated, and `claude plugin validate plugins/anvilos-data` passed.

## Handoffs
- Skills → `anvilos-core:skill-authoring`.
- Agents → `anvilos-core:agent-authoring`.
- Workflows → `anvilos-core:workflow-authoring`.
- Release of the new version → `anvilos-operations:release-management`.
