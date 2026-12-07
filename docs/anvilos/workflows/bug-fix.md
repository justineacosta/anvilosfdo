# Bug Fix Workflow

Use for defects, failing tests, and unexpected behavior.

## Entry criteria
- Scope and authorized project/environment are known.
- Relevant project instructions and prior decisions have been read.
- Material questions have been confirmed; do not repeat answered questions.

## Phases

### 1. Reproduce

Capture exact steps, environment, observed/expected behavior, error and logs.

### 2. Isolate

Use `systematic-debugging`; build falsifiable hypotheses and test them.

### 3. Regression test

Write a test that fails for the observed defect where feasible.

### 4. Fix

Apply the smallest root-cause correction; avoid unrelated refactors.

### 5. Verify

Confirm regression test fails before fix and passes after, then run relevant suite.

### 6. Report

Document root cause, change, test evidence, and known adjacent risks.

## Completion record

Record completed/skipped/blocked phases, approvals, decisions, artifacts, tests and actual outcomes, outstanding risks, and next owner in `.anvilos/state/` or the project's existing delivery documentation. Skipped phases need a reason. Do not mark a phase complete without evidence.
