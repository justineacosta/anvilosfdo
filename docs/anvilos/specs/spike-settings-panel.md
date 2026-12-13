# Spike: settings panel risks (0.7.0)

**Date:** 2026-12-13 · **Plan:** `docs/superpowers/plans/2026-12-13-anvilos-settings-ui.md`, Task 0 · **Claude Code:** 2.1.346

A throwaway function-hook mod (`anvilos-settings-spike`, deleted afterwards) was loaded into a live session. It reported what a panel can see and do. It used a tool the model could call, because Claude can't type a slash command itself.

## (a) Finding anvilos-core's engine from the panel: reliable

| Probe | Result |
|---|---|
| `$.plugin.root` | the mod's own folder, absolute |
| Engine `plugins` state | name, scope and state only, with no folder |
| `$.fs.exists` outside the project | works (`E:/GitHub/anvilosfdo/plugins/anvilos-core/engine/cli.mjs` → true) |
| `$.fs.read` of `~/.claude/plugins/installed_plugins.json` (`USERPROFILE` from `$.env.get`) | works; `anvilos-core@anvilos` entries carry `scope`, `projectPath` and `installPath` (`…/plugins/cache/anvilos/anvilos-core/<version>`) |
| `$.process.run(['node', '<core>/engine/cli.mjs', '--version'])` | exit 0, `0.6.0` |

The panel tries these folders in order, keeping the first that holds `engine/cli.mjs`:
1. `<plugin root>/../anvilos-core`: this repo, a folder marketplace, `--plugin-dir`.
2. `<plugin root>/../../anvilos-core/<version>`: the plugin cache, same release.
3. `installPath` from `installed_plugins.json`: this project's install first, then user scope.

If none holds it, the panel says so and points to `/anvilos-core:settings`.

## (b) The panel's command name

- `$.command.register` makes bare commands only (`/<name>`; letters, digits, `_`, `-`). It can't make `/anvilos-settings:panel`.
- A plugin's `commands/panel.md` does give `/anvilos-settings:panel`: the spike's `commands/panel.md` showed up as `anvilos-settings-spike:panel` in `$.command.list()`.
- **Design kept:** the plugin ships `commands/panel.md`, so the name is `/anvilos-settings:panel`, as the spec says.
  - The mod's `command.run` hook on that name opens the pane directly.
  - If a host doesn't let a mod answer a markdown command, the command reaches Claude, and its text tells Claude to call the mod's `open_panel` tool, which opens the pane.
  - Either way `/anvilos-settings:panel` works.
  - Checked live afterwards: it doesn't. Claude Code only lets a `command.run` hook answer a command the module registered on `$`, so `/anvilos-settings:panel` reaches the model, which opens the pane with the `open_panel` tool.

## (c) Minimum Claude Code version

Verified on 2.1.346, the build that wrote the types. No minimum version is documented. The docs say "a Claude Code build with function-hook plugins (verified on 2.1.346)". Older builds ignore the module, and `/anvilos-core:settings` still works there.
