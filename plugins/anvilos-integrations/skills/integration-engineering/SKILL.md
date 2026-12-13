---
name: integration-engineering
description: >-
  Designs and builds integrations between systems and with third-party SaaS APIs: sync or async patterns, boundary
  contracts, sandbox-first SDKs, retries with idempotency, rate limits, failure isolation, secure credentials, cost and
  data-sharing review. Use when connecting services or providers.
---

# Integration Engineering

## Purpose
Connect systems so that a slow, failing or changing partner degrades gracefully instead of taking you down or silently corrupting data.

## When to use
- Also covers third-party SaaS APIs (payments, email, messaging, CRM, storage, auth): sandbox-first development, official SDKs, signed webhooks, rate limits, cost and data-sharing review (merged from `external-service-integration` in 0.6.0): follow [references/external-service-integration.md](references/external-service-integration.md).
- Connecting two services, a service to a queue, or an internal system to a partner.
- Designing how data moves between systems (sync calls, events, batch files).
- Integrations that fail intermittently, duplicate data or drift out of sync.
- Not for MCP servers: see `anvilos-integrations:mcp-integration`.

## Method
1. **Discover before invoking:** confirm which services, credentials and tools actually exist; never assume an integration is present.
2. **Choose the pattern:** synchronous request/response when the caller needs the answer now; asynchronous events or queues when work can happen later or must survive partner outages; batch for bulk transfers.
3. **Define the contract** for every message or call (schema, required fields, versioning) at the boundary.
4. **Plan for failure:** timeouts on every call, retries with exponential backoff and jitter for transient errors only, a circuit breaker or fallback for persistent failure, and a dead-letter queue for messages that keep failing.
5. **Make processing idempotent:** use idempotency keys or deduplicate on message IDs, because retries and at-least-once delivery cause duplicates.
6. **Map data explicitly:** field mapping, units, time zones, ID translation; validate inbound data before use.
7. **Secure credentials:** least-privilege keys from a secret store, never in code or logs; rotate on a schedule.
8. **Reconcile:** a periodic check that both sides agree (counts, checksums or a status sweep), with alerts on drift.
9. **Test** with contract tests and failure-injection tests (timeouts, 500s, duplicates, out-of-order delivery).

## Decision rules
- **Retry only idempotent operations, or make them idempotent first.**
- **Never retry on 4xx validation errors;** fix the request instead.
- **Async beats sync** when the partner's availability shouldn't limit yours.
- **Every queue has a dead-letter path** and someone watching it.
- **Out-of-order delivery is normal;** use versions or timestamps to ignore stale updates.
- **External writes are sensitive operations** and need approval before running against real systems.

## Checklist
- [ ] Integration availability discovered, not assumed.
- [ ] Pattern chosen with a reason (sync, async, batch).
- [ ] Contract defined and validated at the boundary.
- [ ] Timeouts, bounded retries with backoff, and dead-letter handling.
- [ ] Idempotent processing of retried or duplicate messages.
- [ ] Explicit data mapping and validation.
- [ ] Credentials least-privilege, from a secret store, rotatable.
- [ ] Reconciliation check and drift alerting.
- [ ] Contract and failure-injection tests.

## Anti-patterns
- **Infinite retries** with no backoff (a retry storm).
- **Assuming exactly-once delivery.**
- **Synchronous chains of five services** for one user request.
- **Silent data drift** with no reconciliation.
- **Shared admin credentials** across environments.

## Verification and evidence
- Run contract and failure-injection tests via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- External writes against real systems need `approve --op external-write --target <system/environment> --statement "<user's words>"` first.
- Record integration risks via `risk add` with mitigations.

## Example
Orders must reach a warehouse system that is down a few hours a month. Pattern: publish `order.placed` to a queue; a worker calls the warehouse API with a 10-second timeout, retrying up to 6 times with exponential backoff and jitter, then dead-lettering with an alert. The warehouse call carries the order ID as an idempotency key. A nightly reconciliation compares order counts and statuses and alerts on mismatch. Tests simulate timeouts, 503s and duplicate deliveries.

## Handoffs
- Webhooks → `anvilos-integrations:webhook-engineering`.
- Integration test suites → `anvilos-integrations:integration-testing`.
- Implementation agent → `anvilos-engineering:integration-engineer`; contract review → `anvilos-integrations:provider-contract-reviewer`.
