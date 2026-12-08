---
name: reliability-review
description: >-
  Reviews how a system behaves when things fail: dependencies, timeouts, retries, idempotency, overload, partial
  failure, data integrity and recovery, against stated availability and recovery targets. Use for systems with
  important availability or data-integrity needs, before releasing changes to critical paths.
---

# Reliability Review

## Purpose
Find the failures a change will meet in production (slow or missing dependencies, retries, overload, crashes mid-operation) and make sure each one degrades safely and recovers.

## When to use
- A change adds or alters a call to a database, queue, cache or external service on a user-facing path.
- Availability, latency or recovery targets (SLOs, RTO, RPO) apply.
- Background jobs, queues, scheduled tasks or multi-step operations are added.
- Not for measuring speed: use `anvilos-quality:performance-engineering`. Not for operating incidents: use `anvilos-operations:incident-response`.

## Method
1. **State the targets:** the SLO (for example 99.9% of checkout requests succeed in under 1 s over 30 days), the error budget it implies, and recovery objectives (RTO, RPO) where data matters.
2. **Map dependencies** on the path: each call, whether it's required or optional, and what happens if it is slow, down or returns garbage.
3. **Check each call:** a timeout shorter than the caller's own deadline; retries only for idempotent operations, with exponential backoff, jitter and a cap; a circuit breaker or bulkhead where one slow dependency could exhaust shared resources.
4. **Check idempotency and partial failure:** unsafe operations take an idempotency key; multi-step work uses a transaction, an outbox or a saga with compensation; a crash between steps leaves no orphaned or double-applied state.
5. **Check overload behaviour:** bounded queues and pools, rate limits, back-pressure, and load shedding that drops low-priority work first.
6. **Check degradation:** optional features fail closed or hide, with cached or default responses where safe; required ones fail with a clear error, not a hang.
7. **Check recovery:** health checks that test real readiness, restart safety, replayable jobs, tested backups and restore, and a rollback path for the release.
8. **Check detection:** alerts tied to the SLO (error-rate and latency burn), and dashboards for each dependency.

## Decision rules
- **Every network call has a timeout.** No timeout is a finding.
- **Retry only what is safe to repeat;** retrying a non-idempotent payment or email without a key is a defect.
- **Retries multiply load:** total attempts across layers must stay bounded (retry in one layer, not every layer).
- **At-least-once delivery means duplicate handling:** consumers must be idempotent.
- **A backup that has never been restored is not a backup.**
- **Severity follows user impact and data risk,** not code style.

## Checklist
- [ ] Targets (SLO, error budget, RTO and RPO where relevant) stated.
- [ ] Every dependency call has a timeout, and retries are safe and bounded.
- [ ] Unsafe operations are idempotent; partial failures can't corrupt state.
- [ ] Overload is bounded and sheds load deliberately.
- [ ] Optional dependencies degrade gracefully.
- [ ] Health checks, restart, replay, restore and rollback are covered.
- [ ] Alerts tie to the SLO.

## Anti-patterns
- **Default client timeouts** (often none or minutes).
- **Retry storms:** immediate retries without backoff, at several layers.
- **Health checks that always return OK.**
- **"It never fails in staging"** as the evidence.
- **Hiding errors** behind silent fallbacks that serve wrong data.

## Verification and evidence
- Record the review via `anvilos-core:delivery-orchestrator` as review evidence for the `operational` gate (`evidence record`, kind `review`, findings with severity).
- Prove failure handling with tests that simulate timeouts, errors and duplicates: `evidence run --task <id> --kind test -- <command>`.
- Record accepted reliability gaps with `risk add` (probability and impact 1–5, mitigation).

## Example
A checkout change calls a new tax service. Review findings: the HTTP client has no timeout (Important: a slow tax service hangs checkout); the order-create call is retried by both the client library and the job runner (Important: duplicate orders possible without an idempotency key). Fixes: a 2 s timeout with one retry and jitter, a cached tax rate as fallback for under 10 minutes of outage, and an idempotency key on order creation. Tests simulate a hanging tax service and a duplicate submission; both pass.

## Handoffs
- Production monitoring and alerts → `anvilos-operations:observability-operations`.
- Data integrity and transactions → `anvilos-engineering:database-engineering`.
- Release and rollback → `anvilos-operations:deployment-release`.
- Independent operational review → `anvilos-operations:sre-reviewer`.
