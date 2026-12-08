---
name: webhook-engineering
description: >-
  Designs webhook producers and consumers that are authenticated, replay-safe and idempotent: signature verification
  over the raw body, timestamp tolerance, deduplication by event ID, fast acknowledgement with background processing,
  retries with backoff and a dead-letter path. Use when sending or receiving webhooks.
---

# Webhook Engineering

## Purpose
Deliver and process events between systems so that forged, replayed, duplicated or out-of-order events can't cause wrong results.

## When to use
- Receiving webhooks from a provider (payments, GitHub, email, CRM).
- Sending webhooks to customers or other services.
- Webhooks are being missed, duplicated or processed twice.
- Not for general provider clients and polling: use `anvilos-integrations:integration-engineering`.

## Method
**Receiving:**
1. **Verify the signature** with the provider's scheme over the raw request body (before JSON parsing), using a constant-time comparison and the endpoint's own secret.
2. **Check the timestamp** against a tolerance (for example 5 minutes) to reject replays.
3. **Deduplicate** by the event ID: record processed IDs and skip repeats; processing must be idempotent anyway.
4. **Acknowledge fast** (2xx within a few seconds) after storing the event; do the work in a background job.
5. **Handle order:** don't assume events arrive in order; use the event's timestamp or fetch the current state from the provider's API before acting.
6. **Fail visibly:** return non-2xx only when you want a retry; failed background jobs go to a dead-letter queue with alerting.

**Sending:**
7. **Sign every request** (HMAC-SHA256 over timestamp and body) and send an event ID and timestamp header.
8. **Retry with exponential backoff and jitter** for a bounded period; disable endpoints that fail persistently and tell their owner.
9. **Version the payload** and document every event type; let receivers rotate secrets with overlapping validity.

## Decision rules
- **Unsigned or unverified webhooks are untrusted input;** never act on them.
- **Verify over the raw bytes;** re-serialised JSON breaks signatures and invites bypasses.
- **At-least-once delivery is the norm:** every consumer must tolerate duplicates.
- **The webhook says something happened; the API says what's true now.** For money or access changes, confirm state with the provider before acting.
- **Never log full payloads** containing personal or payment data.

## Checklist
- [ ] Signatures verified over the raw body with constant-time comparison.
- [ ] Timestamp tolerance enforced.
- [ ] Event IDs deduplicated; handlers idempotent.
- [ ] Fast acknowledgement; slow work in background jobs.
- [ ] Out-of-order events handled.
- [ ] Failures reach a dead-letter path with alerts.
- [ ] Outgoing webhooks signed, retried with backoff, versioned.

## Anti-patterns
- **Skipping verification in development** and forgetting to enable it.
- **Doing slow work inside the request,** causing timeouts and duplicate retries.
- **Using `==` for signature comparison.**
- **Granting access or marking orders paid** from the payload alone, without idempotency.
- **Retrying forever** at a fixed interval.

## Verification and evidence
- Test with recorded or provider-generated sample events via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`, covering a valid event, a bad signature, an old timestamp, a duplicate and an out-of-order pair.
- Use the provider's test mode or CLI forwarding for local checks; never point a production provider at a development machine without the user's approval.

## Example
A payments webhook receiver: it reads the raw body, verifies the provider signature with the endpoint secret and a 5-minute tolerance, stores the event by ID (a unique constraint makes duplicates a no-op), returns 200, and queues a job. The job fetches the payment from the provider's API and marks the order paid only if it's still unpaid. Tests cover a forged signature (rejected), a replay of an old event (rejected) and a duplicate delivery (processed once).

## Handoffs
- Provider clients and retries → `anvilos-integrations:integration-engineering`.
- Testing integrations → `anvilos-integrations:integration-testing`.
- GitHub webhooks → `anvilos-integrations:github-integration`.
- Integration implementation agent → `anvilos-engineering:integration-engineer`.
