# Greenfield Product Workflow

Use for a new application or substantial product foundation.

## Entry criteria
- Scope and authorized project/environment are known.
- Relevant project instructions and prior decisions have been read.
- Material questions have been confirmed; do not repeat answered questions.

## Phases

### 1. Discovery

Clarify users, problems, business objective, success measures, constraints, and non-goals. Use `product-discovery` and `brainstorming`. Obtain approval for the problem framing.

### 2. Requirements

Create testable functional and non-functional requirements, workflows, roles, and acceptance criteria.

### 3. Architecture

Define boundaries, data ownership, API contracts, security posture, deployability, and key ADRs.

### 4. UX/design

Use `plan-canvas` for meaningful visual decisions; inspect design tokens and get explicit approval.

### 5. Vertical slice

Implement one thin end-to-end workflow that exercises UI, API, auth, and persistence.

### 6. Expansion

Add modules incrementally with TDD, integration tests, and bounded parallel agents.

### 7. Hardening

Run security, accessibility, performance, privacy, reliability, and regression checks.

### 8. Release/handoff

Use staging, explicit production approval, smoke checks, observability, documentation, and ownership handoff.

## Completion record

Record completed/skipped/blocked phases, approvals, decisions, artifacts, tests and actual outcomes, outstanding risks, and next owner in `.anvilos/state/` or the project's existing delivery documentation. Skipped phases need a reason. Do not mark a phase complete without evidence.
