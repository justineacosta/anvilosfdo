---
description: Resume an Anvilos delivery after an interruption.
argument-hint: "[delivery-id]"
---

Use the `workflow-resume` skill. Start with `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" recover reconcile` (changes no work state), explain the findings, and resume from the earliest invalid phase. If `design status` shows a linked Claude Design canvas, run the `claude-design-handoff` change check after reconciling. Never repeat irreversible or external operations automatically.
