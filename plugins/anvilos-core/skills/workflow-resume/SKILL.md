---
name: workflow-resume
description: >-
  Resumes an Anvilos delivery after an interruption by reconciling the engine's recorded state with the actual repository, then
  continuing from the earliest invalid point. Use when resuming a delivery or v0.1.0 workflow, after a crash or context loss, or for /anvilos-core:resume.
---

# Workflow Resume

## Protocol (spec §31)
1. Find the delivery: `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" delivery list` (the active one is starred). If the user named one, use `delivery use <id>`.
2. **Reconcile before doing anything else:** `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" recover reconcile --json`. It changes no work state (it only appends a `recover.reconciled` history entry) and never re-runs commands. It reports:
   - interrupted tasks
   - missing or stale evidence
   - stale approvals and contract answers
   - HEAD movement since the last checkpoint
   - uncommitted changes outside every task's owned paths
   - stale project knowledge
3. Explain the findings to the user in plain words, and say where you will resume (`earliestInvalidPhase`) and why.
4. For each finding, follow the engine's `nextActions`:
   - Re-run stale verification with `evidence run --task <id> -- <cmd>`.
   - Ask the user to re-approve stale gates, and record their words.
   - Refresh stale answers with `contract answer`.
   - Decide with the user whether unowned changes belong to the delivery. Never discard them.
5. **Never repeat** deployments, migrations, payments, external writes or destructive actions because their status is uncertain. Check the real system state first, and ask.
6. Trust the repository over a record that contradicts it, and record the correction (task fail/block, change request, or a new evidence run).
7. **Claude Design canvas:** if `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" design status` shows a linked canvas, run the `anvilos-engineering:claude-design-handoff` skill's change check (fresh snapshot, then `design diff`) after reconciling. If the artifacts tools are unavailable, say the canvas check could not run.
8. Continue with `delivery-orchestrator` from the reconciled phase. Run `checkpoint <label>` after re-establishing a verified state.

## Legacy (v0.1.0) workflows
If only `.anvilos/state/workflows/<id>.json` exists, offer `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" delivery import-workflow <id> --type … --size …`. The original is never modified, and v1 approval markers are not imported: re-confirm those with the user.

## Missing or corrupt state
If the engine reports `BAD_STATE`, preserve the file. Reconstruct from repository artifacts and reports, and ask the user before treating any inferred decision as approved.
