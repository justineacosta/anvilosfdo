# Existing Product Feature Change

Use when extending behavior in a live application.

## Entry criteria
- Scope and authorized project/environment are known.
- Relevant project instructions and prior decisions have been read.
- Material questions have been confirmed; do not repeat answered questions.

## Phases

### 1. Understand

Read project instructions, current implementation, user request, and related tests. Ask one confirm-the-details question for any unresolved behavior.

### 2. Impact audit

Map affected routes, components, API/data contracts, permissions, and consumers.

### 3. Decision

Compare options only where materially different. Preserve existing behavior outside scope.

### 4. Plan

Create small tasks with dependencies, tests, and rollback considerations.

### 5. Implement

Use TDD and the smallest complete change. Record justified shortcuts with upgrade triggers.

### 6. Verify

Run focused and relevant broader tests; review diff and regression risks.

### 7. Handoff

Update docs/state and report evidence, assumptions, deviations, and remaining work.

## Completion record

Record completed/skipped/blocked phases, approvals, decisions, artifacts, tests and actual outcomes, outstanding risks, and next owner in `.anvilos/state/` or the project's existing delivery documentation. Skipped phases need a reason. Do not mark a phase complete without evidence.
