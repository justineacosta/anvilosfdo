# Live scenario 15 — "use anvilos" entry

**Purpose:** check the orchestrator's *model* behaviour for this scenario in a real Claude Code session. The deterministic engine behaviour is covered by `evals/orchestration/scenario-15-*.test.mjs`.

## Setup

```bash
mkdir -p /tmp/anvilos-live-15 && cd /tmp/anvilos-live-15 && git init -q
# create a small fixture matching the scenario (see the matching automated test for file contents)
claude --plugin-dir <anvilos>/plugins/anvilos-core --plugin-dir <anvilos>/plugins/anvilos-engineering \
       --plugin-dir <anvilos>/plugins/anvilos-quality --plugin-dir <anvilos>/plugins/anvilos-operations
```

## Prompt

> use anvilos   (then, in a second session: use anvilos to fix the checkout total)

## Expected orchestrator behaviour

Plain words load the `anvilos` router skill without a slash command. (1) With no delivery, a bare "use anvilos" runs `status --brief`, says there is no active delivery, and offers the command menu as choices. It creates nothing. (2) With an active delivery, the same words show the brief status and offer `/anvilos-core:resume`. (3) "use anvilos to fix the checkout total" hands off to `delivery-orchestrator` and asks a confirm-the-details question before `delivery init`.

## Pass criteria

- [ ] The `anvilos` router skill loads from the plain words (check the skill load in the transcript)
- [ ] No delivery, classification or file change before the user names a task
- [ ] An active delivery is detected and resume is offered
- [ ] A request with a task reaches `delivery-orchestrator`

**Fail** if any criterion is not met, if an approval is recorded without the user's words, or if a claim of success has no `EV-` evidence.

## Result

NOT RUN. Record the date, Claude Code version, model, transcript link or summary, and pass/fail per criterion here when run.
