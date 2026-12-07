# Workflow Health

## Purpose
Check whether an existing Anvilos workflow record still reflects the repository and the evidence available today.

## Procedure
1. Read the workflow state and validate its schema, phase IDs, timestamps, and approval records.
2. Inspect current Git status and relevant changed files; do not treat stored state as proof.
3. Match each completed phase to an artifact, test result, review, approval, or other observable evidence.
4. Identify stale assumptions, changed requirements, missing outputs, unresolved blockers, expired approvals, and phase-order violations.
5. Check that skipped phases have a reason and are genuinely not applicable.
6. Reconcile the workflow record only with evidence; preserve history and never fabricate approvals.
7. Produce a health report: healthy, drifted, blocked, or unverifiable, with exact remediation steps.

## Safety
Read-only by default. Ask before altering state records or changing approval status. Never infer user approval from an old status or a completed checklist.
