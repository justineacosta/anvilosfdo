# Incident Response Workflow

Use for production degradation, security events, or data integrity incidents.

## Entry criteria
- Scope and authorized project/environment are known.
- Relevant project instructions and prior decisions have been read.
- Material questions have been confirmed; do not repeat answered questions.

## Phases

### 1. Declare

Assign severity, incident lead, timeline, affected services and user impact.

### 2. Stabilize

Preserve evidence, use safe containment, and avoid irreversible actions.

### 3. Diagnose

Correlate logs, metrics, traces, releases, dependencies, and external-provider status.

### 4. Recover

Select reversible mitigation, obtain approval for high-impact actions, and verify recovery.

### 5. Communicate

Provide concise, time-stamped status and clearly label confirmed/unknown facts.

### 6. Learn

Write blameless post-incident review, contributing factors, and tracked corrective actions.

## Completion record

Record completed/skipped/blocked phases, approvals, decisions, artifacts, tests and actual outcomes, outstanding risks, and next owner in `.anvilos/state/` or the project's existing delivery documentation. Skipped phases need a reason. Do not mark a phase complete without evidence.
