---
description: Run a scoped, independent security review.
argument-hint: "[scope]"
---

Use `threat-modeling` and `security-engineering`. Discover the available tools first, and never run intrusive testing against systems without explicit authorization.

If an Anvilos delivery is active (check with the `anvilos-core:delivery-orchestrator` skill's `status`), record the review through that skill's engine as `evidence record` with `"gate": "security"`, the reviewer as `--actor` and the findings with severities. Then run `quality evaluate security`. Critical findings block release and cannot be waived.
If anvilos-core is not installed, say "evidence not recorded (anvilos-core engine unavailable)".
