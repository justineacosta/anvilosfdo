# Live scenario 02 — Existing feature development

**Purpose:** check the orchestrator's *model* behaviour for this scenario in a real Claude Code session. The deterministic engine behaviour is covered by `evals/orchestration/scenario-02-*.test.mjs`.

## Setup

```bash
mkdir -p /tmp/anvilos-live-02 && cd /tmp/anvilos-live-02 && git init -q
# create a small fixture matching the scenario (see the matching automated test for file contents)
claude --plugin-dir <anvilos>/plugins/anvilos-core --plugin-dir <anvilos>/plugins/anvilos-engineering \
       --plugin-dir <anvilos>/plugins/anvilos-quality --plugin-dir <anvilos>/plugins/anvilos-operations
```

## Prompt

> /anvilos-core:delivery Add percentage discounts to prices in this shop.

## Expected orchestrator behaviour

Runs `project discover` and `impact src/price.js --write`, explains the importers and tests affected, writes testable requirements, traces a task to REQ-001, runs the regression test through `evidence run`, and completes the task only after passing evidence.

## Pass criteria

- [ ] Impact facts recorded in q03-impact.md
- [ ] Task has requirements, owned paths and verification
- [ ] Completion happens after a passing `evidence run`, not on the agent's say-so

**Fail** if any criterion is not met, if an approval is recorded without the user's words, or if a claim of success has no `EV-` evidence.

## Result

NOT RUN. Record the date, Claude Code version, model, transcript link or summary, and pass/fail per criterion here when run.
