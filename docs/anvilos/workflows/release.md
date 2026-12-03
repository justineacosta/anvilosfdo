# Release Workflow

Use before deploying a feature or application release.

## Entry criteria
- Scope and authorized project/environment are known.
- Relevant project instructions and prior decisions have been read.
- Material questions have been confirmed; do not repeat answered questions.

## Phases

### 1. Scope

Identify commit/branch, artifact, changelog, deployment target, and release owner.

### 2. Evidence

Collect tests, code review, security, accessibility, performance, migration, and observability status.

### 3. Readiness

Verify environment variables are present without printing values, dependencies are available, and rollback is feasible.

### 4. Staging

Deploy and smoke-test staging where available.

### 5. Approval

Obtain explicit user approval for production deployment and any migration/destructive action.

### 6. Deploy

Use the approved pipeline and record deployment ID/status. Do not infer success from command submission.

### 7. Post-deploy

Run smoke checks, monitor signals, and invoke rollback/mitigation only with required approval.

## Completion record

Record completed/skipped/blocked phases, approvals, decisions, artifacts, tests and actual outcomes, outstanding risks, and next owner in `.anvilos/state/` or the project's existing delivery documentation. Skipped phases need a reason. Do not mark a phase complete without evidence.
