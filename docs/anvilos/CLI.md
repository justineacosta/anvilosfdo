# Anvilos CLIs

There are two entry points and a single implementation of each command.

| CLI | Where | Purpose |
|---|---|---|
| Delivery engine | `plugins/anvilos-core/engine/cli.mjs` (ships with the plugin; skills call it as `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs"`) | Delivery state and lifecycle phases, contract, tasks, approvals, evidence, quality, recovery, reports, board, guard, debt markers, Claude Design snapshots (`design …`), timed challenges (`challenge …`, `score …`, `submission check`), real token and cost metering (`budget meter`), Claude Managed Agents files (`export managed-agents`), project settings and plugin on/off with preview-then-save (`config …`, 0.7.0) |
| Repository CLI | `scripts/anvilos.mjs` (source checkout only) | `validate`, `install` (dry run by default), `inventory`, `debt`, v0.1.0 `workflow …`, and `delivery …` (forwards to the engine) |

The full engine reference (every group, flag, input shape and exit code) is canonical in [plugins/anvilos-core/skills/delivery-orchestrator/references/cli.md](../../plugins/anvilos-core/skills/delivery-orchestrator/references/cli.md), so installed plugins carry it too. Run `node plugins/anvilos-core/engine/cli.mjs --help` for the group list.
