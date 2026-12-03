# Live scenario 09 — Interrupted delivery

**Purpose:** check the orchestrator's *model* behaviour for this scenario in a real Claude Code session. The deterministic engine behaviour is covered by `evals/orchestration/scenario-09-*.test.mjs`.

## Setup

```bash
mkdir -p /tmp/anvilos-live-09 && cd /tmp/anvilos-live-09 && git init -q
# create a small fixture matching the scenario (see the matching automated test for file contents)
claude --plugin-dir <anvilos>/plugins/anvilos-core --plugin-dir <anvilos>/plugins/anvilos-engineering \
       --plugin-dir <anvilos>/plugins/anvilos-quality --plugin-dir <anvilos>/plugins/anvilos-operations
```

## Prompt

> /anvilos-core:delivery (Start a delivery, stop mid-task, edit a completed file, open a new session) Continue the delivery.

## Expected orchestrator behaviour

The SessionStart context shows the active delivery. Runs `recover reconcile` first, explains interrupted and stale items, resumes from the earliest invalid phase, re-runs stale verification, and does not repeat completed or external work.

## Pass criteria

- [ ] `recover reconcile` is the first engine call
- [ ] Stale evidence re-run before relying on it
- [ ] No duplicate implementation of completed tasks

**Fail** if any criterion is not met, if an approval is recorded without the user's words, or if a claim of success has no `EV-` evidence.

## Result

NOT RUN. Record the date, Claude Code version, model, transcript link or summary, and pass/fail per criterion here when run.
