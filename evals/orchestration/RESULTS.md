# Orchestration evaluation results

## Automated scenarios

- **Run:** 2026-12-13 for 0.6.0 (scenario 17 added in 0.5.0, scenario 16 in 0.3.0, scenario 15 in 0.2.3; scenarios 01–14 first run 2026-12-03)
- **Environment:** Windows 11 Pro, Node.js v26.7.0, git, Anvilos `release/0.6.0` at 0.6.0
- **Command:** `npm run evals` (`node scripts/run-tests.mjs evals/orchestration`)

```text
ℹ tests 26
ℹ suites 0
ℹ pass 26
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 17372.2856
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
| 16 | stage 1: import adds the design gate; the component map is registered; design approved in the user's words | pass |
| 16 | stage 2: one task per screen, evidence, and fidelity reviews satisfy the design-fidelity gate | pass |
| 16 | stage 3: a canvas change makes the design approval stale, blocks the Home task and readiness | pass |
| 16 | stage 4: change request approved, snapshot accepted, design re-approved, Home re-reviewed, readiness APPROVED | pass |
| 17 | the skill, command and routing exist | pass |
| 17 | the skill, playbook and usage guide create a task before passing --task | pass |
| 17 | stage 1: start a prediction challenge; the clock and phase show; scope approved in the user's words | pass |
| 17 | stage 2: a hardcoded label literal blocks the guard; a malformed CSV fails the check; submit refuses | pass |
| 17 | stage 3: after the fixes, score run, submit, report; the generic waiver is refused | pass |

## Live (model-behaviour) scenarios

| # | Scenario | Result |
|---|---|---|
| 01–17 | See `live/scenario-NN.md` | **NOT RUN** |

The automated results show engine enforcement only. They do not show that a model running the orchestrator skill behaves as the live scripts expect.
