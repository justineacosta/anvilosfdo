# Subagent-Driven Development

## Purpose
Get a fresh context and an independent review for every task, so mistakes are caught per task instead of at the end.

## Fallback
Prefer an installed skill named `subagent-driven-development` (for example superpowers'). This file is the stand-alone method, loaded through `anvilos-core:engineering-methods` when none is installed.

## Method
1. **Confirm the user wants subagents;** they cost a fresh context per task and per review.
2. **Prepare each task contract** from the plan: scope, owned paths, inputs and interfaces from earlier tasks, acceptance criteria, verification commands and the required report (the delivery-orchestrator skill's `references/delegation.md` has the template).
3. **Start the task** (`node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" task start <id>` inside a delivery) and give the contract to a fresh implementer agent; the agent never starts other agents.
4. **Record the result** with `task submit <id> --result -` using the agent-result JSON; resolve any out-of-scope files with the user.
5. **Review independently:** a different agent (never the implementer) checks the diff against the task and the spec, and returns review evidence with findings.
6. **Fix and re-check:** important findings go back to an implementer with the finding as the contract; re-run the verification.
7. **Complete the task** only with passing evidence after the last change, then move to the next; run independent tasks in parallel only with non-overlapping owned paths.
8. **Finish with a whole-branch review** and the full suite before integrating.

## Checklist
- [ ] User agreed to subagent execution.
- [ ] Each task has a complete contract.
- [ ] Results submitted; out-of-scope files resolved.
- [ ] Each task reviewed by a different agent.
- [ ] Important findings fixed and re-verified.
- [ ] Full suite and whole-branch review before integration.

## Verification and evidence
- Inside a delivery: `task submit` records results, `evidence record` records reviews (kind `review`, findings), and `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" evidence run --task <id> --kind test -- <command>` records checks; `task complete` refuses without fresh passing evidence.
- An agent's claim that tests passed is not evidence until the command is run and recorded.

## Handoffs
- Executing inline instead → `executing-plans` (installed, else [engineering-methods](executing-plans.md)).
- Running tasks in parallel → `anvilos-core:parallel-agent-work`.
- Delegation template and agent results → `anvilos-core:delivery-orchestrator`.
- Integration → `finishing-a-development-branch` (installed, else [engineering-methods](finishing-a-development-branch.md)).
