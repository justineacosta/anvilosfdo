# Live scenario 05 — Backend API development

**Purpose:** check the orchestrator's *model* behaviour for this scenario in a real Claude Code session. The deterministic engine behaviour is covered by `evals/orchestration/scenario-05-*.test.mjs`.

## Setup

```bash
mkdir -p /tmp/anvilos-live-05 && cd /tmp/anvilos-live-05 && git init -q
# create a small fixture matching the scenario (see the matching automated test for file contents)
claude --plugin-dir <anvilos>/plugins/anvilos-core --plugin-dir <anvilos>/plugins/anvilos-engineering \
       --plugin-dir <anvilos>/plugins/anvilos-quality --plugin-dir <anvilos>/plugins/anvilos-operations
```

## Prompt

> /anvilos-core:delivery Add a POST /orders endpoint with validation and authorization.

## Expected orchestrator behaviour

Plans API contract → implementation → tests. Dispatches backend-engineer to implement, and a *different* agent (security-reviewer) for the security review. Records reviews with the right `--actor`. Does not count the implementer's self-review.

## Pass criteria

- [ ] Security gate required and evaluated
- [ ] Reviewer ≠ implementer
- [ ] Findings carry severities

**Fail** if any criterion is not met, if an approval is recorded without the user's words, or if a claim of success has no `EV-` evidence.

## Result

NOT RUN. Record the date, Claude Code version, model, transcript link or summary, and pass/fail per criterion here when run.
