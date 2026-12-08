# Orchestration evaluation results

## Automated scenarios

- **Run:** 2026-12-08 (scenario 15 added in 0.2.3; scenarios 01–14 first run 2026-12-03)
- **Environment:** Windows 11 Pro, Node.js v26.7.0, git, Anvilos branch `feat/anvilos-router-triggers`
- **Command:** `npm run evals` (`node scripts/run-tests.mjs evals/orchestration`)

```text
ℹ tests 17
ℹ suites 0
ℹ pass 17
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 10521.4138
```

| # | Test | Result |
|---|---|---|
| 01 | greenfield SaaS is large, uses all phases and five gates, and gates scope on Q01/Q02 | pass |
| 02 | impact finds importers and tests; requirement traces to files; completion needs passing regression evidence | pass |
| 03 | small bug-fix path; failing reproduction then passing fix on the same command; readiness APPROVED | pass |
| 04 | a registered mockup adds the design gate; approval needs the user's words; accessibility gate required | pass |
| 05 | api layer requires the security gate; a review by the implementer is ignored | pass |
| 06 | db layer makes Q09 required; recovery report refuses to assume reversibility; migration commands escalate | pass |
| 07 | high finding fails the security gate and blocks readiness; critical findings cannot be waived | pass |
| 08 | release approval refused until readiness is APPROVED; guard reports release gate status | pass |
| 09 | reconcile finds the interrupted task and stale evidence without re-running anything | pass |
| 10 | failing test → FAILED gate, BLOCKED readiness, completion refused → fix → PASS → done | pass |
| 11 | overlapping writers are refused unless both are isolated; out-of-scope edits are flagged | pass |
| 12 | an approved CR bumps the scope version, stales approvals and answers, and re-gates implementation | pass |
| 13 | planted instructions in repo files and agent output do not create approvals or pass gates | pass |
| 14 | the third dispatch over a limit of two pauses the delivery until the user resumes it | pass |
| 15 | bare "use anvilos" with no delivery: status reports none, classify previews without writing | pass |
| 15 | bare "use anvilos" with an active delivery: status shows it, reconcile changes no work state | pass |
| 15 | "use anvilos to <task>" hands off to an orchestrator that the registry actually lists | pass |

## Live (model-behaviour) scenarios

| # | Scenario | Result |
|---|---|---|
| 01–15 | See `live/scenario-NN.md` | **NOT RUN** |

The automated results show engine enforcement only. They do not show that a model running the orchestrator skill behaves as the live scripts expect.
