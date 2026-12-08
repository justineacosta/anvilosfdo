---
name: worktree-management
description: >-
  Creates, uses and cleans up Git worktrees so risky or parallel work happens in isolation: a git-ignored location,
  one branch per worktree, a clean baseline test run before starting, and removal that never forces away uncommitted
  files. Use when isolation protects the current working tree or lets writers work in parallel. Stand-alone fallback;
  an installed equivalent (for example superpowers' worktree-management or using-git-worktrees) is preferred.
---

# Worktree Management

## Purpose
Give each risky or parallel piece of work its own working directory and branch, so it can't disturb other work, and clean up without losing anything.

## Fallback
When an installed equivalent exists (for example superpowers' skill of the same name), the registry prefers it and this skill should not be used. This is the stand-alone method for environments without it.

## Method
1. **Check whether you're already isolated:** compare `git rev-parse --git-dir` with `git rev-parse --git-common-dir`; if they differ, you're in a worktree already.
2. **Pick the location:** the project's convention if it has one, otherwise `.worktrees/<name>` inside the repository, confirmed as git-ignored (`git check-ignore .worktrees`) so worktrees are never committed.
3. **Create it with its own branch:** `git worktree add .worktrees/<name> -b <branch>` from the intended base.
4. **Set up and baseline:** install dependencies in the worktree and run the test suite before changing anything, so later failures can be told apart from existing ones.
5. **Work only inside the worktree** for that task; inside a delivery, start the task with `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" task start <id> --isolation worktree` so the engine can allow overlapping owned paths; it allows the overlap only when both tasks are worktree-isolated.
6. **Integrate** through the normal finish: merge or pull request, with tests re-run on the merged result.
7. **Clean up:** `git worktree remove <path>` for worktrees you created, then `git worktree prune`. If removal is refused because of modified or untracked files, show them and ask; never use `--force` without the user's say-so.

## Checklist
- [ ] Existing isolation checked.
- [ ] Location git-ignored.
- [ ] One branch per worktree, from the right base.
- [ ] Baseline test run recorded before changes.
- [ ] Work stayed inside the worktree.
- [ ] Cleanup removed only your worktrees and kept uncommitted files.

## Verification and evidence
- Record the baseline and final suite runs; inside a delivery use `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" evidence run --task <id> --kind test -- <command>`.
- `git worktree list` shows what exists before and after cleanup.

## Handoffs
- Running several writers at once → `anvilos-core:parallel-agent-work`.
- Integrating and cleaning up after the work → `anvilos-core:finishing-a-development-branch`.
