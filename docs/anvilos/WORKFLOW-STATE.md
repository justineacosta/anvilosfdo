# Workflow State and Resumption

## Delivery state (0.2.0)

Deliveries managed by the Full Delivery Orchestrator live in `.anvilos/deliveries/<id>/`:

| Path | Content | Git |
|---|---|---|
| `delivery.json` | Authoritative record (schema v2: `schemas/delivery.schema.json`). Written only by the engine, atomically and under a lock | commit |
| `reports/` | Contract reports Q01–Q10 and the final report. Generated blocks are refreshed; human text is preserved | commit |
| `evidence/EV-*.log` | Redacted command output, capped at 64 KB | commit |
| `checkpoints/` | State snapshots taken at gate approvals and on demand | commit |
| `canvas.html` | Generated read-only board | ignored (per-delivery `.gitignore`) |

Other files:
- `.anvilos/active` names the active delivery.
- `.anvilos/project.json` holds project knowledge.
- `.anvilos/config.json` is optional project configuration.

**Recovery:** `recover reconcile` compares the record with git and the evidence. It reports interrupted tasks, stale or missing evidence, stale approvals and answers, HEAD movement and unowned changes. It never re-runs anything.

The rest of this page describes the v0.1.0 workflow-state helper, which remains supported.

## v0.1.0 workflow state

## Location

Workflow state is local to the target project:

`.anvilos/state/workflows/<workflow-id>.json`

Anvilos does not sync this folder to a remote service. Add `.anvilos/state/` to the target project's ignore rules if it contains only local planning state.

## State contract

See `schemas/workflow-state.schema.json`. State includes schema version, workflow identity, status, phase list, approval markers, decisions, assumptions, blockers, artifacts, event history, and next action.

## Lifecycle

- `pending`: not started.
- `in_progress`: actively being worked.
- `completed`: phase has evidence supporting completion.
- `blocked`: a dependency or decision prevents safe progress.
- `skipped`: not applicable, with a recorded reason.

Workflow-level status is `in_progress`, `blocked`, `completed`, or `cancelled`.

## Checkpoint rules

A checkpoint records what the agent/user says happened. It does not validate that claim by itself. Before resuming, compare state with the Git tree, artifacts, and test output. A phase marked completed but lacking evidence must be reopened or explicitly accepted as unverified.

## Approval markers

The CLI requires `--approval approved` to mark a built-in approval phase complete. This flag is a local record only; it is not an independent identity/authorization mechanism. The agent must obtain explicit user approval in the conversation and only then record that status.

## Recovery

If state is missing or malformed, preserve the file. Reconstruct from durable project artifacts and ask the user before treating inferred decisions as approved. Never repeat production deployment, database migrations, payments, external writes, or destructive actions automatically during resume.
