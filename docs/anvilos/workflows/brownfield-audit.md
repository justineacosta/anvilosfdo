# Brownfield Application Audit

Use to assess an existing codebase before large work.

## Entry criteria
- Scope and authorized project/environment are known.
- Relevant project instructions and prior decisions have been read.
- Material questions have been confirmed; do not repeat answered questions.

## Phases

### 1. Scope

Confirm repo, environments, modules, user roles, access boundaries, and audit depth.

### 2. Inventory

List routes/screens, APIs, models, background jobs, integrations, test suites, CI/CD, and operational docs.

### 3. Trace

Follow critical workflows from UI through API/domain layer into persistence and external side effects.

### 4. Classify

Mark capabilities complete, partial, mocked, disconnected, missing, broken, or unknown.

### 5. Review

Assess security, data integrity, reliability, accessibility, performance, observability, and maintainability.

### 6. Prioritize

Produce evidence-backed gaps with impact, severity, effort, dependencies, and validation plan.

## Completion record

Record completed/skipped/blocked phases, approvals, decisions, artifacts, tests and actual outcomes, outstanding risks, and next owner in `.anvilos/state/` or the project's existing delivery documentation. Skipped phases need a reason. Do not mark a phase complete without evidence.
