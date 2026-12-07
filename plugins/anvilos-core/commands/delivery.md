---
description: Start or continue an end-to-end delivery with the Anvilos Full Delivery Orchestrator.
argument-hint: "[goal, feature or delivery-id]"
---

Load the `delivery-orchestrator` skill and follow it for: $ARGUMENTS

- If a delivery is already active (`node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" status`), confirm whether to continue it; when resuming, use `workflow-resume` first.
- Otherwise classify, `delivery init`, `project discover`, and work through the phases and the ten-question contract.
- Stop at every approval gate. Record approvals only from the user's own words.
- Never deploy, run production migrations, or perform destructive or external operations without an explicit, recorded approval.
