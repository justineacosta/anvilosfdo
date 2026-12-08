---
name: external-service-integration
description: >-
  Integrates third-party SaaS APIs (payments, email, messaging, CRM, storage, auth providers): sandbox-first development,
  official SDKs, webhooks with signature checks, rate limits, error handling, cost and data-sharing review. Use when adding
  or changing a dependency on an external provider's API.
---

# External Service Integration

## Purpose
Depend on an outside provider without letting its outages, limits, API changes or costs surprise you, and without leaking data or credentials.

## When to use
- Adding a payment, email, SMS, CRM, storage, search or identity provider.
- Changing how an existing provider is called, or upgrading its API version.
- Provider failures, rate-limit errors or unexpected bills.
- Not for internal service-to-service integration: use `anvilos-integrations:integration-engineering`.

## Method
1. **Read the provider's current documentation** for the exact API version, limits, error codes and webhook behaviour; note the version you build against.
2. **Develop in the sandbox or test mode** with test credentials; never test against live accounts.
3. **Use the official SDK** where one exists and is maintained; pin its version.
4. **Wrap the provider** behind a small adapter in your code so the rest of the system doesn't depend on its types, and so it can be faked in tests.
5. **Handle provider behaviour:** timeouts, retries only for retryable errors (respecting `Retry-After`), idempotency keys where the provider supports them, and clear handling of declines or permanent failures.
6. **Webhooks:** verify signatures and timestamps, respond quickly and process asynchronously, and deduplicate by event ID.
7. **Review data sharing:** what personal data goes to the provider, whether that's necessary, and whether contracts and privacy notices allow it.
8. **Watch cost and limits:** expected volume against pricing and quotas, with alerts before hitting them.
9. **Test** the adapter against fakes, plus a sandbox integration test, including failure cases.

## Decision rules
- **Sandbox first; live keys only in production configuration,** never in code or tests.
- **Retry only what the provider documents as retryable,** with backoff and an idempotency key.
- **Webhook payloads are untrusted** until the signature is verified.
- **Send the minimum personal data** the provider needs.
- **Switching providers should change one adapter,** not the whole codebase.
- **Live-mode actions** (charges, sends) during testing are external writes and need approval.

## Checklist
- [ ] API version and limits noted from current documentation.
- [ ] Built and tested against the sandbox with test credentials.
- [ ] Official SDK pinned (or a justified direct API client).
- [ ] Provider wrapped in an adapter; faked in unit tests.
- [ ] Timeouts, retryable-only retries, and idempotency keys.
- [ ] Webhooks verified, deduplicated and processed asynchronously.
- [ ] Data shared with the provider minimised and allowed.
- [ ] Cost and quota alerts in place.

## Anti-patterns
- **Provider SDK types spread across the codebase.**
- **Testing with live keys.**
- **Trusting webhook bodies without signature checks.**
- **Retrying declined payments automatically.**
- **Sending full customer records** when an ID would do.

## Verification and evidence
- Run adapter and sandbox tests via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- Live writes need `approve --op external-write --target <provider/environment> --statement "<user's words>"`; financial operations use `--op financial`.
- Record data-sharing decisions with `anvilos-quality:privacy-data-governance`.

## Example
Adding a payment provider. Built against its sandbox with test keys and the official SDK pinned. A `PaymentGateway` adapter exposes `createPaymentIntent(orderId, amount)`, using the order ID as the idempotency key. Card declines are shown to the user and never retried; network timeouts retry twice. The webhook endpoint verifies the signature, stores the event ID to skip duplicates, and queues processing. Only the order ID and amount are sent; no address data.

## Handoffs
- Webhook details → `anvilos-integrations:webhook-engineering`.
- Internal integration patterns → `anvilos-integrations:integration-engineering`.
- Privacy review → `anvilos-quality:privacy-data-governance`.
- Contract review agent → `anvilos-integrations:provider-contract-reviewer`.
