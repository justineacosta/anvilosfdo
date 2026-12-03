# Security Remediation Workflow

Use for a verified vulnerability or control gap.

## Entry criteria
- Scope and authorized project/environment are known.
- Relevant project instructions and prior decisions have been read.
- Material questions have been confirmed; do not repeat answered questions.

## Phases

### 1. Triage

Confirm finding, affected assets, exploit preconditions, severity, and exposure. Do not probe unauthorized systems.

### 2. Threat context

Update threat model and identify related trust boundaries and blast radius.

### 3. Mitigation

Choose a minimal complete fix; include secrets/session/data implications.

### 4. Test

Add regression and negative tests, including unauthorized access and boundary conditions.

### 5. Review

Have a separate read-only security reviewer validate the patch and residual risk.

### 6. Release

Use staged rollout, explicit production approval, monitoring, and rollback/containment plan.

## Completion record

Record completed/skipped/blocked phases, approvals, decisions, artifacts, tests and actual outcomes, outstanding risks, and next owner in `.anvilos/state/` or the project's existing delivery documentation. Skipped phases need a reason. Do not mark a phase complete without evidence.
