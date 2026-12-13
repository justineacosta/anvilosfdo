# Anvilos Settings

A settings panel beside the chat for Anvilos. Use it to choose a preset, set autonomy, pick the approval gates for each job size, set budgets (including token and cost limits), and turn Anvilos plugins on or off. Nothing is saved until you press **Preview** and then **Save**.

```text
/anvilos-settings
```

`/anvilos-settings` opens the pane straight away. `/anvilos-settings:panel` does the same through Claude, which opens it with the plugin's `open_panel` tool.

## What it does

- **Tabs:** Preset · General · Gates · Budgets · Plugins.
- **Preview, then Save:** the panel shows each change as `path: before → after`. If the file changed after you opened the panel, the save is refused and the panel asks you to review again.
- **Guardrails:**
  - Scope and release gates stay on for every job size.
  - Autonomy goes from 1 to 4.
  - `anvilos-core` stays on.
  - Settings the panel doesn't know about are kept as they are.
  - Guarded-command patterns (`sensitiveOperations.extraPatterns`) are shown read-only; edit them by hand.
- **Plugins:** changes go to the scope you pick: local, project or user. The default is the scope Anvilos was installed in. If a narrower scope already sets that plugin, which would win, Preview warns you. Run `/reload-plugins` after saving.
- **If a save fails:** if the file changed, or one part saved and the next didn't, the panel keeps your unsaved edits, re-reads the files and tells you what was already saved.
- **One-time hint:** in a project with no `.anvilos/config.json`, the first session shows a short toast pointing to the panel.

## How it works

The panel is a function-hook plugin (`hooks/register.tsx`). It never writes files itself. Every read, preview and save runs anvilos-core's engine `config` command, the same one `/anvilos-core:settings` uses. Under the plugin boundary, this plugin may call the engine's `config` group and nothing else, and a test enforces that.

It finds anvilos-core's engine in this order:
1. a sibling folder (this repository, a folder marketplace or `--plugin-dir`);
2. the plugin cache for the same version;
3. Claude Code's `installed_plugins.json`.

## Requirements

- `anvilos-core` (a dependency).
- A Claude Code build with function-hook plugins (verified on 2.1.346). On older builds the panel doesn't load. Use `/anvilos-core:settings`, which offers the same settings through selection menus.
- `anvilos-core` installed **and switched on**. The panel declares it as a dependency, so installing the panel brings it in. If `anvilos-core` is installed but turned off, Claude Code skips the panel without a message: `/anvilos-settings` won't be listed. Turn core back on (`/plugin`, or `enabledPlugins` in your settings) and run `/reload-plugins`.
