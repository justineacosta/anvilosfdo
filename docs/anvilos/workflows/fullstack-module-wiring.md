# Full-Stack Module Wiring

Use to connect all pages and user interactions in a module to real backend behavior.

## Entry criteria
- Scope and authorized project/environment are known.
- Relevant project instructions and prior decisions have been read.
- Material questions have been confirmed; do not repeat answered questions.

## Phases

### 1. Map screens

Inventory pages, routes, buttons, tables, forms, tabs, actions, roles, and user journeys.

### 2. Map data

Connect each screen/action to entities, endpoints, server operations, external providers, and permissions.

### 3. Inspect contracts

Review API client, DTOs, runtime validation, response envelopes, errors, auth and DB model.

### 4. Backend first

Implement missing authorization, domain logic, constraints, transactions, persistence, and audit.

### 5. Frontend connect

Wire queries/mutations, forms, filters, pagination, navigation, uploads, and state refresh.

### 6. States

Implement loading, empty, validation, success, forbidden, not found, conflict, and error states.

### 7. Verify

Test role boundaries, real persistence, edge cases, failure/retry, and full workflows.

## Completion record

Record completed/skipped/blocked phases, approvals, decisions, artifacts, tests and actual outcomes, outstanding risks, and next owner in `.anvilos/state/` or the project's existing delivery documentation. Skipped phases need a reason. Do not mark a phase complete without evidence.
