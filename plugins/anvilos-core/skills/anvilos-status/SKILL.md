---
name: anvilos-status
description: >-
  Shows the state of Anvilos deliveries (phase, gates, contract gaps, tasks, readiness, risks, budget, next actions) and the
  capabilities actually available. Use for /anvilos-core:status or whenever someone asks where a delivery stands.
---

# Anvilos Status

1. Run `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" status --json`. If there is no active delivery, run `delivery list` and say so.
2. Summarize plainly:
   - status and phase
   - gates (approved, missing, stale)
   - contract questions still missing or stale
   - task counts and ready tasks
   - release readiness: as last computed, with the time; suggest `quality readiness` to refresh it
   - open risks
   - budget use
   - issues
   - the next action
3. When asked about capabilities, run `registry scan` and report counts and overlaps. Installed status may be "unknown" if the plugins directory can't be read.
4. For a visual view, run `canvas render` and use the plan-canvas skill to show or publish the board.
5. **Claude Design canvas:** when the brief shows a `Design:` line, run `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" design status` and report pending or declined canvas changes. Offer, or run when asked, the `anvilos-engineering:claude-design-handoff` change check (it needs the artifacts tools; without them, say the check could not run).
6. Report only what the engine shows. If the record looks stale (for example the HEAD moved), recommend `recover reconcile` rather than guessing.
