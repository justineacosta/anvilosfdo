---
name: backend-engineering
description: >-
  Implements server-side behaviour: request handling, business logic, persistence, background jobs and integrations, with
  validation at the boundary, explicit error handling, transactions and observability. Use for API endpoints, services, jobs
  and server-side features.
---

# Backend Engineering

## Purpose
Build server-side behaviour that is correct under real conditions (bad input, retries, partial failure, concurrency) and observable when something goes wrong.

## When to use
- Implementing or changing endpoints, services, background jobs or server-side integrations.
- Fixing server-side defects.
- Not for interface design before build: use `anvilos-engineering:api-contract-design`; not for schema design: use `anvilos-engineering:database-engineering`.

## Method
1. **Read the contract and requirements** for the task, plus the existing module's conventions (layering, error handling, logging, test style).
2. **Keep layers clear:** transport (parse and validate input, map errors to responses) → application logic (rules and orchestration) → persistence and external adapters.
3. **Validate at the boundary** with a schema; reject invalid input with field-level errors before any side effect.
4. **Enforce authorization in the application layer** for every operation and record access.
5. **Make side effects safe:** wrap related writes in a transaction; make retried operations idempotent; never call slow external services while holding a database transaction.
6. **Handle failure explicitly:** timeouts on every outbound call, typed or well-defined errors, and no swallowed exceptions.
7. **Add observability:** structured logs with request or correlation IDs (no secrets or personal data), and metrics for key operations.
8. **Test** the logic with unit tests and the endpoint or job with integration tests, including failure paths.

## Decision rules
- **Business rules live in the application layer,** not in controllers or database triggers (unless a database constraint is the right integrity guard).
- **Every outbound call has a timeout** and a defined behaviour when it fails.
- **Jobs and webhooks are at-least-once:** design handlers to be idempotent.
- **Configuration comes from the environment;** no hard-coded secrets or hosts.
- **Return generic errors to clients** and log the detail server-side with the correlation ID.
- **Follow the module's existing patterns** unless the task is explicitly to change them.

## Checklist
- [ ] Input validated at the boundary with field-level errors.
- [ ] Authorization enforced for every operation.
- [ ] Multi-step writes in a transaction; retries idempotent.
- [ ] Timeouts and failure handling on outbound calls.
- [ ] Structured logs with correlation IDs; no secrets or personal data in logs.
- [ ] Unit and integration tests, including failure paths.
- [ ] Changes stay within the task's owned paths.

## Anti-patterns
- **Fat controllers** with business logic and SQL mixed into request handling.
- **Catch-and-ignore** exception handling.
- **External calls inside database transactions.**
- **Logging whole request bodies.**
- **Non-idempotent job handlers** that double-charge or double-send on retry.

## Verification and evidence
- Run the task's verification commands via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>` (and `--kind build` or `--kind typecheck` where the project has them).
- Submit the task result with the files changed and checks run; completion needs passing, current evidence.
- Backend layers make the security gate required: request an independent review (`anvilos-quality:security-engineering`).

## Example
Task: `POST /orders`. The handler validates the body with a schema (422 on failure) and requires a session. The service checks stock, creates the order and its lines in one transaction, and stores the idempotency key with the response so a retried request returns the original 201. The payment-provider call happens after commit with a 10-second timeout; failure marks the order `payment_pending` for a retry job. Tests: unit (stock rules), integration (201, 422, 409 and an idempotent retry).

## Handoffs
- Contract questions → `anvilos-engineering:api-contract-design`.
- Data changes → `anvilos-engineering:database-engineering`.
- External providers → `anvilos-integrations:external-service-integration`.
- Implementation agent → `anvilos-engineering:backend-engineer`; review → `anvilos-quality:code-reviewer`.
