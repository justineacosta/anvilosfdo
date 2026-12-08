---
name: writing-plans
description: >-
  Turns an approved design into a small, testable, dependency-ordered implementation plan: files, interfaces, exact tests
  and verification commands per task. Use after the design is agreed and before multi-step implementation. Stand-alone
  fallback; an installed equivalent (for example superpowers' writing-plans) is preferred.
---

# Writing Plans

## Purpose
Give whoever implements the work every decision they can't make alone (files, names, interfaces, values, tests) as bite-sized, verifiable tasks in a safe order.

## Fallback
When an installed equivalent exists (for example superpowers' skill of the same name), the registry prefers it and this skill should not be used. This is the stand-alone method for environments without it.

## Method
1. **Start from the approved design;** list its requirements so each maps to a task.
2. **Map files and responsibilities** before tasks: which files are created or changed, and what each owns.
3. **Cut tasks** so each produces one independently testable change, small enough to review.
4. **For each task, state:** files, the interfaces it consumes and produces (exact names and signatures), the failing test to write first, the command that proves it, and the commit.
5. **Order by dependency;** note which tasks can run in parallel without overlapping files.
6. **Add global constraints** (versions, limits, naming rules) and the riskiest untested inputs to watch.
7. **Self-review:** every requirement has a task; names match across tasks; no step says only "handle edge cases".

## Checklist
- [ ] Every requirement maps to at least one task.
- [ ] Each task has files, interfaces, a failing test, a verification command and a commit.
- [ ] Names and signatures are consistent across tasks.
- [ ] Dependency order is explicit; parallel tasks don't share files.
- [ ] Global constraints listed.
- [ ] No placeholder steps.

## Verification and evidence
- In a delivery, record tasks through the engine (`node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" task add …`) with owner, owned paths, dependencies, acceptance criteria and verification commands; check the graph with `task plan`.
- Implementation approval (`approve implementation --statement "…"`) needs the user's words.

## Handoffs
- Executing the plan inline → `anvilos-core:executing-plans`.
- Executing with subagents → `anvilos-core:subagent-driven-development`.
- Parallel work and file ownership → `anvilos-core:parallel-agent-work`.
