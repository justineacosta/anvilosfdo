# Workflow State and Resumption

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
