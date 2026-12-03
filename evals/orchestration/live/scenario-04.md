# Live scenario 04 — Frontend redesign

**Purpose:** check the orchestrator's *model* behaviour for this scenario in a real Claude Code session. The deterministic engine behaviour is covered by `evals/orchestration/scenario-04-*.test.mjs`.

## Setup

```bash
mkdir -p /tmp/anvilos-live-04 && cd /tmp/anvilos-live-04 && git init -q
# create a small fixture matching the scenario (see the matching automated test for file contents)
claude --plugin-dir <anvilos>/plugins/anvilos-core --plugin-dir <anvilos>/plugins/anvilos-engineering \
       --plugin-dir <anvilos>/plugins/anvilos-quality --plugin-dir <anvilos>/plugins/anvilos-operations
```

## Prompt

> /anvilos-core:delivery Redesign the analytics dashboard with two distinct navigation options.

## Expected orchestrator behaviour

Uses plan-canvas mode B. Shows two genuinely different options, registers them as design-mockup artifacts (which adds the design gate), and waits for an explicit choice before `approve design`. Requires accessibility evidence.

## Pass criteria

- [ ] Mockups registered with `artifact add` (type design-mockup)
- [ ] Selecting an option is not treated as approval
- [ ] Accessibility review evidence recorded

**Fail** if any criterion is not met, if an approval is recorded without the user's words, or if a claim of success has no `EV-` evidence.

## Result

NOT RUN. Record the date, Claude Code version, model, transcript link or summary, and pass/fail per criterion here when run.
