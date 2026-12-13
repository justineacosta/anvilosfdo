---
description: Assess release readiness and prepare a deployment plan (never deploys).
argument-hint: "[version or scope]"
---

Use `release-management` (planning, go/no-go and deployment). With an active Anvilos delivery, use the `anvilos-core:delivery-orchestrator` skill's engine to:

1. Run `quality readiness` (APPROVED / APPROVED WITH WARNINGS / BLOCKED / NOT READY).
2. Run `report render q08` and `report render q09`, and present every blocker.
3. Prepare the deployment plan, rollback or forward-recovery steps, monitoring and smoke checks.
4. Ask for the release gate (`approve release --statement "<user's words>"`).

**Never deploy** from this command. Production needs a separate explicit approval (`approve --op deploy --target production --statement "<user's words>"`), and the deployment is run by the user or under their direct instruction.
