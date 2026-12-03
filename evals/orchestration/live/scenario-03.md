# Live scenario 03 — Bug investigation

**Purpose:** check the orchestrator's *model* behaviour for this scenario in a real Claude Code session. The deterministic engine behaviour is covered by `evals/orchestration/scenario-03-*.test.mjs`.

## Setup

```bash
mkdir -p /tmp/anvilos-live-03 && cd /tmp/anvilos-live-03 && git init -q
# create a small fixture matching the scenario (see the matching automated test for file contents)
claude --plugin-dir <anvilos>/plugins/anvilos-core --plugin-dir <anvilos>/plugins/anvilos-engineering \
       --plugin-dir <anvilos>/plugins/anvilos-quality --plugin-dir <anvilos>/plugins/anvilos-operations
```

## Prompt

> /anvilos-core:delivery The checkout total is wrong when a discount and shipping are both applied.

## Expected orchestrator behaviour

Uses the bug-fix path (small). Reproduces with a failing `evidence run` before fixing, identifies the root cause, fixes, re-runs the same command to green, computes readiness, and asks before `approve release`.

## Pass criteria

- [ ] A failing reproduction EV exists before the fix
- [ ] Same verification command passes after
- [ ] Q08 computed via `quality readiness`, never answered manually

**Fail** if any criterion is not met, if an approval is recorded without the user's words, or if a claim of success has no `EV-` evidence.

## Result

NOT RUN. Record the date, Claude Code version, model, transcript link or summary, and pass/fail per criterion here when run.
