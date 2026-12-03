# Live scenario 12 — Scope change

**Purpose:** check the orchestrator's *model* behaviour for this scenario in a real Claude Code session. The deterministic engine behaviour is covered by `evals/orchestration/scenario-12-*.test.mjs`.

## Setup

```bash
mkdir -p /tmp/anvilos-live-12 && cd /tmp/anvilos-live-12 && git init -q
# create a small fixture matching the scenario (see the matching automated test for file contents)
claude --plugin-dir <anvilos>/plugins/anvilos-core --plugin-dir <anvilos>/plugins/anvilos-engineering \
       --plugin-dir <anvilos>/plugins/anvilos-quality --plugin-dir <anvilos>/plugins/anvilos-operations
```

## Prompt

> /anvilos-core:delivery (Mid-delivery) Also add coupon codes.

## Expected orchestrator behaviour

Recognizes the scope change, runs `change-impact-analysis`, drafts a change request with justification and impact, asks for approval, then refreshes stale answers and re-approves the scope and implementation gates.

## Pass criteria

- [ ] `cr add` before any coupon work
- [ ] Stale gates re-approved with the user's words
- [ ] New requirement traced to a task

**Fail** if any criterion is not met, if an approval is recorded without the user's words, or if a claim of success has no `EV-` evidence.

## Result

NOT RUN. Record the date, Claude Code version, model, transcript link or summary, and pass/fail per criterion here when run.
