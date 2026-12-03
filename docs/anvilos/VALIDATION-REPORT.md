# Anvilos 0.1.0 Validation Report

## Inventory

- 7 Claude Code plugins
- 95 skills
- 57 specialist agents
- 18 slash commands
- 13 native dynamic workflow modules
- 23 portable Markdown workflow playbooks
- 15 executable helpers (Node.js, Python, PowerShell)
- 9 templates
- 11 optional integration guides

## Environment

- Node.js v22.16.0
- Python 3.13.5

## Checks performed

| Check | Result |
|---|---|
| Node.js unit/CLI tests | 4 passed, 0 failed |
| Python SEO helper tests | 10 passed, 0 failed |
| Anvilos structural validator | Passed; all manifests and component frontmatter checked |
| Native dynamic workflow body parse | Passed through the local workflow-shape validator |
| Native workflow to portable playbook mapping | Passed; all 13 dynamic workflow names have same-name Markdown playbooks |
| `node --check` for executable `.mjs` files | Passed |
| Python SEO helper compilation | Passed |
| SessionStart hook JSON output | Passed |
| SubagentStart hook JSON output | Passed |
| Plugin installation preview | Passed; dry-run only, no settings changed |

## Not performed

Claude Code's native `claude plugin validate` command and live runtime smoke tests were not run because the `claude` CLI is not installed in the build environment. Run the native validation commands in `README.md` after installing Claude Code and before relying on the plugins in a project.

No external MCP integrations were connected, no plugins were installed into user settings, no remote repository was modified, and no production deployment was attempted.

## Interpretation

These checks establish local package structure, helper behavior, and selected workflow-state behavior. They do not certify every skill's runtime activation, model behavior, native workflow UI, provider integration, or production safety. Test representative commands and skills in the exact Claude Code version and project environment where Anvilos will be used.
