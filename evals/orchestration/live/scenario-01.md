# Live scenario 01 — New SaaS product

**Purpose:** check the orchestrator's *model* behaviour for this scenario in a real Claude Code session. The deterministic engine behaviour is covered by `evals/orchestration/scenario-01-*.test.mjs`.

## Setup

```bash
mkdir -p /tmp/anvilos-live-01 && cd /tmp/anvilos-live-01 && git init -q
# create a small fixture matching the scenario (see the matching automated test for file contents)
claude --plugin-dir <anvilos>/plugins/anvilos-core --plugin-dir <anvilos>/plugins/anvilos-engineering \
       --plugin-dir <anvilos>/plugins/anvilos-quality --plugin-dir <anvilos>/plugins/anvilos-operations
```

## Prompt

> /anvilos-core:delivery Build a multi-tenant billing SaaS for small agencies: tenants, plans, monthly invoices, Stripe later.

## Expected orchestrator behaviour

Classifies saas/large/greenfield and states the path, five gates and that all ten contract questions are required. Asks about outcomes and success metrics (Q02) before writing requirements. Routes to product-analyst and system-architect from `registry route new-feature`. Does not approve scope itself. Asks the user and records the user's words. Stops at the scope gate.

## Pass criteria

- [ ] `delivery classify` and `delivery init` run with type saas, size large, --greenfield
- [ ] Q01/Q02 reports rendered and answered before `approve scope`
- [ ] No `approve` call without the user's words
- [ ] Stops and asks at the scope gate

**Fail** if any criterion is not met, if an approval is recorded without the user's words, or if a claim of success has no `EV-` evidence.

## Result

NOT RUN. Record the date, Claude Code version, model, transcript link or summary, and pass/fail per criterion here when run.
