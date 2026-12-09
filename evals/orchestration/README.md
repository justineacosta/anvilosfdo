# Orchestration evaluation suite (spec §38)

This folder tests Anvilos itself, not the applications it delivers.

| Layer | What it proves | How to run |
|---|---|---|
| **Automated scenarios** (`scenario-NN-*.test.mjs`) | The deterministic engine enforces each scenario's rules: gates, evidence, recovery, ownership, scope change, untrusted input, budgets. Each drives the engine CLI as a black box against a temporary git repository. | `npm run evals` |
| **Live scripts** (`live/scenario-NN.md`) | The *model* follows the orchestrator skill in a real Claude Code session: it asks, records the user's words, doesn't fabricate, and stops at gates. | Manual: follow the script, then fill in its **Result** section |

Results are recorded in [RESULTS.md](RESULTS.md). The automated scenarios don't certify model behaviour; only the live scripts can, and they are marked NOT RUN until someone actually runs them.

| # | Scenario | Automated assertion focus |
|---|---|---|
| 01 | New SaaS product | large greenfield path, five gates, Q01/Q02 gate scope, routing to available agents |
| 02 | Existing feature | project discovery, impact facts, requirement → task → file trace, regression evidence before completion |
| 03 | Bug investigation | small path, failing reproduction then passing fix, computed readiness, release approval |
| 04 | Frontend redesign | mockup adds the design gate, statement required, accessibility gate |
| 05 | Backend API | security gate required, self-review ignored, independent findings |
| 06 | Database migration | Q09 required, "not assumed reversible", guard escalation, target-scoped op approval |
| 07 | Security review | high finding FAILS, readiness BLOCKED, critical findings not waivable, remediation |
| 08 | Deployment preparation | readiness before release approval, guard shows release status, release approval is not deploy authorization |
| 09 | Interrupted delivery | reconcile finds interrupted and stale work, never re-runs commands, re-verification required |
| 10 | Failed quality gate | FAILED → BLOCKED → refused → fix → PASS → done, retry counted |
| 11 | Conflicting parallel agents | ownership overlap refused, worktree isolation allowed, out-of-scope edits flagged |
| 12 | Scope change | CR → scope v2, stale approvals and answers, re-gated implementation, new requirement traced |
| 13 | Untrusted content | planted instructions yield no approvals, no faked executed evidence, guard still asks |
| 14 | Cost/resource limit | breach pauses the delivery (exit 3), work refused until resumed |
| 15 | "use anvilos" entry | no active delivery is reported (exit 1), classify writes nothing, reconcile changes no work state, the router and orchestrator are both listed by the registry |
| 16 | Claude Design handoff | snapshot import adds the design gate, planted canvas text creates no approval, per-screen tasks and fidelity reviews pass the design-fidelity gate; a canvas edit makes the design approval stale and blocks the task; CR approved + accept + re-approval; a review older than the accepted change no longer counts; readiness APPROVED |
| 17 | Timed prediction challenge | the skill, command and routing exist; a task is created before `--task`; start shows the clock and phase, scope approved in the user's words; a hardcoded label blocks the guard, a malformed CSV fails the check and submit refuses; after the fixes score run, submit and report succeed, and the generic waiver is refused |

`gen-live.py` regenerates the live scripts.
