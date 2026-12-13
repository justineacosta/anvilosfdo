---
name: delivery-retrospective
description: >-
  Answers Q10, "how can the next delivery be better?": analyses retries, failed evidence, budget, scope changes and
  review findings into improvement proposals. Use after a delivery, for /anvilos-core:improve, or before `delivery
  complete`.
---

# Delivery Retrospective

## Procedure
1. **Gather the facts** with `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" status --json`, then run `report render q10` and read its generated facts:
   - tasks, retries and failed evidence runs
   - dispatches against the budget, and real usage when recorded (run `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" budget meter --record` first: tokens, cost and the costliest agents)
   - change requests
   - issues
   - review findings
   - time between key history events
2. **Analyse with evidence:**
   - what worked
   - bottlenecks and repeated failures
   - rework and its causes
   - technical debt introduced or found
   - unnecessary complexity
   - agent and skill performance, judged on independent evidence, not the agents' own reports
   - testing gaps
   - reusable solutions
   - automation opportunities
3. **Write the human sections of `reports/q10-retrospective.md`.** Every finding cites a source (evidence id, history event or file). Label opinions as such.
4. **Recommend, but never change governance yourself.** Never edit security policies, permissions, quality gates, approval requirements, budgets, hooks or `.anvilos/config.json` as part of a retrospective. List those as **proposals that need human authorization**, with the trade-off each one carries.
5. Record the answer with `contract answer q10 --status answered --report reports/q10-retrospective.md`. Then, if all tasks are done or cancelled, run `delivery complete`.

## Output
- Three to seven prioritized, actionable improvements (owner, effort, expected effect).
- Reusable patterns worth capturing.
- Explicitly separated proposals for policy or permission changes, for the user to decide.
