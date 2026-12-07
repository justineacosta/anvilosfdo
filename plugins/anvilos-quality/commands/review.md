---
description: Review the current changes independently.
argument-hint: "[scope or task id]"
---

Use `code-review` (read-only first). Prioritize correctness, security, data integrity, regression, performance and accessibility, and cite exact paths and lines.

If an Anvilos delivery is active (check with the `anvilos-core:delivery-orchestrator` skill's `status`), record the review through that skill's engine as `evidence record` with `"gate": "code-review"`, `--actor` set to the reviewer (never the task's owner), the reviewed task ids and the findings with severities. Then run `quality evaluate code-review`.
If anvilos-core is not installed, say "evidence not recorded (anvilos-core engine unavailable)".
