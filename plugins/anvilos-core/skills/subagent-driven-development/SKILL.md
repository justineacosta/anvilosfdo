---
name: subagent-driven-development
description: >-
  Executes a plan by giving each task to a fresh implementer agent with a complete task contract, then having an
  independent reviewer check it before the next task starts, and integrating with the full suite. Use for larger plans
  with independent tasks when subagents are available. Stand-alone fallback; an installed equivalent (for example
  superpowers' subagent-driven-development) is preferred.
---

# Subagent-Driven Development

## Purpose
Get a fresh context and an independent review for every task, so mistakes are caught per task instead of at the end.

## Fallback
When an installed equivalent exists (for example superpowers' skill of the same name), the registry prefers it and this skill should not be used. This is the stand-alone method for environments without it.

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
- Executing inline instead → `anvilos-core:executing-plans`.
- Running tasks in parallel → `anvilos-core:parallel-agent-work`.
- Delegation template and agent results → `anvilos-core:delivery-orchestrator`.
- Integration → `anvilos-core:finishing-a-development-branch`.
