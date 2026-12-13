# Executing Plans

## Purpose
Turn an approved plan into working, verified code without drifting from it silently or losing track after an interruption.

## Fallback
Prefer an installed skill named `executing-plans` (for example superpowers'). This file is the stand-alone method, loaded through `anvilos-core:engineering-methods` when none is installed.

## Method
1. **Work in isolation:** a feature branch or worktree, never directly on the main branch without the user's consent.
2. **Read the plan and its spec once,** note global constraints, and check tasks that consume each other's interfaces for conflicts.
3. **Keep a progress record** (the delivery's task statuses, or a ledger file) and resume from it after any interruption instead of from memory.
4. **For each task:** read it in full; start it (`node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" task start <id>` inside a delivery); write the failing test, watch it fail for the right reason, implement, and watch it pass.
5. **Run every verification command** the task names and compare the output with what the plan expects. If the code is wrong, debug it; if the plan is wrong, make the smallest change that satisfies the spec and record the decision and its cost if wrong.
6. **Commit** as the plan says. Inside a delivery, record the result with `task submit <id> --result -` (the agent-result JSON), which moves the task to review, then `task complete <id>`, which needs passing evidence recorded after the last change.
7. **Stop and ask** before any production, destructive, migration, credential, publishing, external-write or financial operation (including push and merge), and when the plan is so broken that every path is a guess.
8. **Finish with one independent review** of the whole branch; fix important findings test-first, and list the decisions you made and the minor findings you deferred.

## Checklist
- [ ] Isolated branch or worktree.
- [ ] Progress record kept and used to resume.
- [ ] Each task test-first; every verification compared with its expected result.
- [ ] Every deviation recorded as a decision.
- [ ] Tasks completed only with fresh passing evidence.
- [ ] Independent whole-branch review done; decisions and deferred items reported.

## Verification and evidence
- Inside a delivery, record each verification with `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" evidence run --task <id> --kind test -- <command>`; `task submit <id> --result -` must come first; `task complete <id>` refuses without passing evidence after the last change.
- Report test results from the actual output, never from expectation.

## Handoffs
- Delegating tasks to subagents instead → `subagent-driven-development` (installed, else [engineering-methods](subagent-driven-development.md)).
- Debugging a failing step → `systematic-debugging` (installed, else [engineering-methods](systematic-debugging.md)).
- Integrating the finished branch → `finishing-a-development-branch` (installed, else [engineering-methods](finishing-a-development-branch.md)).
