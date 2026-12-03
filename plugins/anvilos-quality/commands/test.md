---
description: Plan or run risk-based tests and record the results as evidence.
argument-hint: "[scope or task id]"
---

Use `testing-qa`. Inspect the project scripts, run safe targeted tests and then the broader suites, and report actual results. Never weaken or skip tests.

If an Anvilos delivery is active (check with the `anvilos-core:delivery-orchestrator` skill's `status`), run each command through that skill's engine (`evidence run --task <id> --kind test -- <command>`) so results are recorded, then run `quality evaluate tests`.
If anvilos-core is not installed, run the tests normally and say "evidence not recorded (anvilos-core engine unavailable)".
