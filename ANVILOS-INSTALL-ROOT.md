# Install Anvilos directly in this project root

This overlay is designed to be extracted into an existing application repository. It deliberately does not replace your root `README.md`, `CLAUDE.md`, `package.json`, `.gitignore`, application `docs/`, or application `tests/`.

## 1. Validate the source tree

```powershell
node scripts/anvilos.mjs validate
```

## 2. Preview the project-scope plugin installation

```powershell
node scripts/anvilos.mjs install --scope project --plugins all
```

The preview makes no changes.

## 3. Apply after reviewing the preview

```powershell
node scripts/anvilos.mjs install --scope project --plugins all --apply
```

This registers the local marketplace rooted at this repository and installs all seven plugins at project scope. The plugin source remains in `./plugins/` in this repository; Claude Code loads local marketplace plugin files from that source tree. The marketplace registration itself is recorded in your Claude Code user settings, while project-scope plugin enablement is recorded in `.claude/settings.json`.

## 4. Reload and verify

```powershell
claude plugin list
```

In an open Claude Code session:

```text
/reload-plugins
```

Then try a command such as `/anvilos-core:delivery`.

## 5. Merge project instructions safely

Do not overwrite an existing root `CLAUDE.md`. Review `ANVILOS-CLAUDE-ADDENDUM.md` and merge the relevant workflow instructions into your existing `CLAUDE.md`.

`ANVILOS.md` is the Anvilos overview. Keep your application's existing `README.md` and link to `ANVILOS.md` if helpful.

## 6. Merge ignore rules and npm scripts safely

Review `ANVILOS-GITIGNORE.txt` and append only relevant entries to the existing `.gitignore`.

`ANVILOS-PACKAGE-REFERENCE.json` is a reference, not a replacement for your application's `package.json`. Add the desired scripts manually if they do not conflict with existing scripts.

## Root layout

- `.claude-plugin/marketplace.json`: local marketplace catalog.
- `plugins/`: seven plugin source directories, each containing its own skills, agents, commands, hooks, workflows, and plugin scripts.
- `scripts/`: Anvilos project inventory, validation, workflow-state, install, and debt utilities.
- `schemas/`, `config/`, `templates/`, `extensions/`, `evals/`: supporting project-level resources.
- `docs/anvilos/`: Anvilos documentation, kept separate from application docs.
- `anvilos-tests/`: Anvilos test suite, kept separate from application tests.
- `.anvilos/state/`: created by the workflow CLI as workflows are initialized; decide whether to ignore this local state in Git.

## Notes

- Plugin sources stay in the repository. Claude Code's enabled plugin runtime still uses its plugin loader/cache mechanism; project scope makes the plugin configuration part of the repository.
- Each collaborator needs Claude Code and must register/install the local marketplace for their own machine after cloning. The project settings record enables the selected plugins for the repository.
- Review all hook and integration configuration before enabling it. Anvilos does not automatically install optional MCP servers or external services.
