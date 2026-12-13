# Installation and Upgrade

## Prerequisites

- Claude Code installed and authenticated. The hooks use exec form (`command` + `args`), verified on 2.1.346; see [COMPATIBILITY.md](COMPATIBILITY.md).
- Node.js 20+ for Anvilos helper CLI.
- Python 3.10+ for local SEO helpers.
- Git recommended for project inventory, worktrees, and debt scanning.

## Install from local marketplace

Preview only:

```bash
node scripts/anvilos.mjs install --scope user --plugins all
```

Apply:

```bash
node scripts/anvilos.mjs install --scope user --plugins all --apply
```

Select only the plugins needed:

```bash
node scripts/anvilos.mjs install --scope user --plugins anvilos-core,anvilos-engineering,anvilos-quality --apply
```

Project scope (run from the target project):

```bash
node /absolute/path/to/anvilos/scripts/anvilos.mjs install --scope project --plugins anvilos-core,anvilos-engineering --apply
```

Local scope:

```bash
node /absolute/path/to/anvilos/scripts/anvilos.mjs install --scope local --plugins all --apply
```

User scope is intended for your global user configuration. Project scope writes project settings; local scope writes local project settings. The marketplace registration step may be stored in user-level Claude Code configuration. Inspect settings before and after installation, especially in managed/team environments.

## Native validation

Run `claude plugin validate <path-to-plugin>` for each plugin. Anvilos `validate` performs local structural checks only; it is not a substitute for native Claude Code validation.

## Upgrade

1. Back up local settings and project plugin configuration.
2. Update the Anvilos repository.
3. Review `CHANGELOG.md` and changed manifests.
4. Run structural and native validation.
5. Reapply the selected plugin install commands only after reviewing the dry run.
6. Verify plugin status and test a representative command/skill.

## Uninstall

Use Claude Code's supported plugin uninstall command for the exact installed plugin and scope. Anvilos does not automatically remove marketplace registrations or edit user/project settings because those may be shared with other plugins. The only settings Anvilos ever changes are the `enabledPlugins` entries for its own plugins, and only when you turn one on or off through `/anvilos-core:settings` or the settings panel after previewing the change.

## Windows

Use the same Node CLI from PowerShell. `scripts/install.ps1` is a convenience wrapper. The underlying script uses Node's process APIs with shell execution disabled.
