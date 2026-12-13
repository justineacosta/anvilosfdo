---
name: engineering-methods
description: >-
  Stand-alone fallback for core engineering methods (brainstorming, writing and executing plans, subagent-driven
  development, systematic debugging, TDD, finishing a branch, worktrees) when no installed equivalent such as
  superpowers exists.
---

# Engineering methods (fallback)

## Purpose
Give Anvilos the core development methods in environments that don't have them installed, without loading eight separate skill descriptions into every session.

## Fallback
Prefer an installed skill with the method's own name (for example superpowers' `brainstorming`, `writing-plans` or `test-driven-development`). The registry resolves those bare names to an installed skill first, and to this skill only when none exists; `registry route` then lists `anvilos-core:engineering-methods` with the method it stands in for. Never use this skill when the installed one is available.

## Method
Read only the reference for the method you need:

| Method | When | Reference |
|---|---|---|
| brainstorming | Before building something new: settle intent, users, success and failure | [references/brainstorming.md](references/brainstorming.md) |
| writing-plans | Turn approved requirements into a step-by-step, verifiable plan | [references/writing-plans.md](references/writing-plans.md) |
| executing-plans | Carry out a written plan yourself, task by task, stopping for sensitive operations | [references/executing-plans.md](references/executing-plans.md) |
| subagent-driven-development | One fresh implementer per task, independent review before the next | [references/subagent-driven-development.md](references/subagent-driven-development.md) |
| systematic-debugging | Root cause of a bug through evidence and one hypothesis at a time | [references/systematic-debugging.md](references/systematic-debugging.md) |
| test-driven-development | Failing test first, minimal code, refactor | [references/test-driven-development.md](references/test-driven-development.md) |
| finishing-a-development-branch | Verify, then merge, open a PR, keep or discard a finished branch with the user | [references/finishing-a-development-branch.md](references/finishing-a-development-branch.md) |
| worktree-management | Isolate parallel writers in git worktrees and clean them up | [references/worktree-management.md](references/worktree-management.md) |

## Checklist
- [ ] Checked for an installed equivalent first (`registry route` or the skill listing).
- [ ] Read only the reference for the method in use, and followed its own checklist.

## Verification and evidence
Each reference names its own checks. Inside an Anvilos delivery, verification runs through `evidence run` via `anvilos-core:delivery-orchestrator`.

## Handoffs
- Multi-step delivery → `anvilos-core:delivery-orchestrator`.
- Running independent tasks at once → `anvilos-core:parallel-agent-work`.
- Keeping the change small → `anvilos-core:minimal-complete-change`.
