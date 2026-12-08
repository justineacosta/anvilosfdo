---
name: integration-testing
description: >-
  Tests the boundaries between the app and its databases, queues and providers: real local dependencies where cheap,
  recorded or contract-checked fakes for third parties, provider sandboxes for end-to-end confidence, and every failure
  response the provider documents. Use when testing external or internal integrations.
---

# Integration Testing

## Purpose
Prove that the app and the systems it talks to agree on requests, responses and failures, without depending on live production services.

## When to use
- A new or changed integration with a provider, service, database or queue.
- Provider behaviour changed, or an integration broke in production.
- Services owned by different teams need a contract between them.
- Not for unit tests of pure logic: use `anvilos-quality:testing-qa`. Not for browser journeys: use `anvilos-integrations:browser-automation`.

## Method
1. **Map the boundary:** every operation the app calls or receives, its inputs, outputs, errors and side effects.
2. **Choose a level per dependency:**
   - databases, caches and queues: run them for real locally (containers or emulators);
   - third-party APIs: a fake or recorded responses at the HTTP boundary for fast tests, plus a smaller set against the provider's sandbox or test mode;
   - internal services: consumer-driven contract tests so either side learns about breaking changes before deploy.
3. **Cover failures deliberately:** timeouts, 4xx validation errors, 401/403, 404, 409 conflicts, 429 rate limits, 5xx, malformed bodies and duplicate webhook deliveries.
4. **Keep fakes honest:** refresh recordings from the sandbox periodically, or verify fakes against the provider's published schema, so they don't drift from reality.
5. **Make tests deterministic:** fixed test data, unique identifiers per run, and cleanup of sandbox records.
6. **Separate suites:** fast fake-based tests on every change; sandbox tests on a schedule or before release, since they're slower and can be flaky for reasons outside your control.

## Decision rules
- **Never test against production providers or production data.**
- **Sandbox credentials only,** from configuration; never committed.
- **Every documented error response the app must handle gets a test.**
- **A fake that's never checked against the real thing is a guess.**
- **Contract changes are versioned;** a breaking change fails the consumer's contract test before release.

## Checklist
- [ ] Every boundary operation listed with errors and side effects.
- [ ] Local real dependencies for databases, caches and queues.
- [ ] Third-party calls faked at the boundary, with a sandbox suite too.
- [ ] Failure responses tested, including rate limits and duplicates.
- [ ] Fakes or recordings checked against the real provider.
- [ ] Sandbox data cleaned up; no production access.

## Anti-patterns
- **Mocking the app's own client class** so the HTTP contract is never exercised.
- **Only testing the happy path.**
- **Tests that pass only when the provider's sandbox is up,** running on every commit.
- **Recordings from a year ago** that no longer match the API.
- **Hard-coded sandbox keys in the repository.**

## Verification and evidence
- Record the fast suite via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- Record sandbox runs separately with the date and provider environment in the task result.
- Report skipped sandbox tests (for example no sandbox credentials available) as not run, never as passed.

## Example
A shipping-rates integration: the fast suite uses an HTTP fake built from the provider's OpenAPI schema and covers success, an invalid postcode (422), rate limiting (429 with `Retry-After`) and a timeout. A nightly suite calls the provider's sandbox with test addresses and refreshes two recorded responses. When the provider renamed a field, the nightly run failed before any customer saw an error.

## Handoffs
- Provider client and retry design → `anvilos-integrations:integration-engineering`.
- Webhook receivers → `anvilos-integrations:webhook-engineering`.
- Test infrastructure and containers → `anvilos-quality:test-automation-engineering`.
- Provider usage review → `anvilos-integrations:provider-contract-reviewer`.
