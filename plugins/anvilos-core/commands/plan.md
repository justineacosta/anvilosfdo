---
description: Analyse a request and produce an approved delivery plan (no implementation).
argument-hint: "[goal]"
---

Load `delivery-orchestrator` and run it for: $ARGUMENTS, from intake through the **implementation-readiness gate** only.

- Classify, then record requirements, risks and tasks (owners, owned paths, dependencies, verification) and Q01–Q07 (and Q09 when required) through `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs"`.
- Present the plan (`task plan`, `report render q05`, `canvas render`) and ask for approval.
- Do not start implementation tasks in this command.
