---
name: parallel-agent-work
description: >-
  Runs agents concurrently without collisions: explicit dependencies, non-overlapping owned paths, engine task batches,
  worktrees for overlapping writers, checks after each batch. Use when independent tasks can run at once.
---

# Parallel Agent Work

## Purpose
Finish independent work faster with several agents while guaranteeing that no two writers edit the same files and every result is integrated and verified.

## When to use
- A plan has tasks with no dependencies between them (for example backend and frontend for an agreed API).
- Read-only analysis can be split across agents (security, tests, architecture).
- Not for sequential work where each step needs the previous one's output. Not for choosing the plan itself: use `writing-plans` (installed, else `anvilos-core:engineering-methods`).

## Method
1. **Make dependencies explicit:** each task's `dependsOn`, and the interfaces it consumes and produces.
2. **Give each writer owned paths** (globs such as `src/checkout/**`) that don't overlap any other active writer's paths; shared files (lock files, route tables, shared types) belong to one task.
3. **Plan batches:** `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" task plan` shows batches, the critical path and graph problems (dependency cycles and missing dependencies); fix them before starting. Owned-path overlaps are only caught when a task starts, so check them yourself while planning.
4. **Start a batch:** `task start <id>` for each ready task. The engine refuses a start if dependencies aren't done, paths overlap an active writer, or the parallel-writer limit is reached. When overlapping writers are unavoidable, start both tasks with `--isolation worktree`; the engine allows the overlap only when both tasks are worktree-isolated.
5. **Brief each agent** with the task contract: scope, owned paths, inputs, acceptance criteria and verification commands.
6. **Collect results:** `task submit <id> --result -` with the agent-result JSON; files outside owned paths are flagged and need a decision.
7. **Integrate after each batch:** merge worktrees if used, run the combined test suite, and resolve interface mismatches before the next batch.
8. **Complete tasks** only with passing evidence recorded after their last change (`task complete <id>`).

## Decision rules
- **No overlapping writers without worktrees.** Read-only agents can share any paths.
- **Shared contracts first:** agree the interface (API spec, types) in an earlier task before parallel implementers start.
- **Out-of-scope edits need a decision:** accept, revert or raise a change request; never merge silently.
- **Respect the parallel-writer limit;** more agents than you can integrate is slower, not faster.
- **Integration is a step:** a batch isn't done until the combined suite passes.

## Checklist
- [ ] Dependencies and interfaces explicit.
- [ ] Owned paths non-overlapping (or worktrees used).
- [ ] `task plan` shows no graph problems.
- [ ] Each agent has a full task contract.
- [ ] Results submitted; out-of-scope files resolved.
- [ ] Combined suite passes after each batch.

## Anti-patterns
- **Two agents editing the same file** "carefully".
- **Starting implementers before the shared contract exists.**
- **Merging everything at the end** and discovering conflicts.
- **Agents starting other agents.**
- **Treating "agent says done" as done** without evidence.

## Verification and evidence
- Record the combined suite after each batch with `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" evidence run --task <id> --kind test -- <command>`.
- `task submit` records each agent's result and flags out-of-scope files; `task complete` refuses without fresh passing evidence.
- Use `status --brief` to give agents the current state.

## Example
Plan: T-001 API contract (done), T-002 backend orders endpoint (`src/api/orders/**`), T-003 frontend orders page (`src/web/orders/**`), T-004 end-to-end test (depends on T-002 and T-003). With T-001 done, `task next` lists T-002 and T-003 as ready together, and `task plan` shows T-004 after them. Both implementers start; T-003's result touches `src/shared/types.ts`, which is flagged, and the user accepts it as part of the contract. The combined suite passes, and T-004 starts.

## Handoffs
- Writing the plan and contracts → `writing-plans` (installed, else `anvilos-core:engineering-methods`).
- Worktree setup and cleanup → `worktree-management` (installed, else `anvilos-core:engineering-methods`).
- Delegation template → `anvilos-core:delivery-orchestrator`.
- Executing with subagents per task → `subagent-driven-development` (installed, else `anvilos-core:engineering-methods`).
