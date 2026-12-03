---
description: Run a delivery retrospective and propose engineering improvements (Delivery Intelligence Q10).
argument-hint: "[delivery-id]"
---

Use the `delivery-retrospective` skill with the active (or named) delivery from `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" status --json`.

Every finding must cite evidence. Never change security policies, permissions, quality gates, budgets or hooks here: list those as proposals for the user to authorize.
