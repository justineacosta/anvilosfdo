---
name: browser-automation
description: >-
  Automates a real browser against the user's own app on a local or approved test environment: stable end-to-end
  journeys with role-based selectors, seeded test data, traces and screenshots on failure, and no third-party logins
  or CAPTCHAs. Use for end-to-end tests, UI verification and screenshots of the app being built.
---

# Browser Automation

## Purpose
Prove that real user journeys work in a real browser, with tests that pass for the right reasons and fail with enough evidence to diagnose.

## When to use
- Critical journeys need end-to-end coverage (sign-up, checkout, the main workflow).
- A UI change needs verifying in a browser, or screenshots are needed for review.
- A bug only reproduces through the UI.
- Not for unit or component tests: use `anvilos-quality:testing-qa`. Not for scraping or automating third-party websites: out of scope.

## Method
1. **Pick the journeys:** the few flows whose failure would hurt users most; leave edge cases to faster lower-level tests.
2. **Choose the target:** a local dev server or an approved test environment the user named. Never production, and never someone else's site.
3. **Seed data per test** through the app's API, fixtures or database factories; each test creates its own user and records, and cleans up or uses isolated data.
4. **Select elements like a user would:** accessible roles and names (`getByRole('button', { name: 'Pay' })`), labels and visible text; `data-testid` only where no accessible handle exists.
5. **Wait on conditions,** not time: assertions that retry until an element, URL or network response appears, with a timeout.
6. **Assert outcomes users care about:** the confirmation message, the saved record, the new URL; not internal implementation details.
7. **Capture evidence on failure:** trace, screenshot, console errors and failed network requests.
8. **Run repeatedly** (for example 20 times) before calling a new test stable; run in CI headless.

## Decision rules
- **Test credentials only:** from the project's fixtures or created by the test; never the user's real accounts.
- **No third-party sign-in pages, payment pages or CAPTCHAs:** stub the provider at the boundary or use its documented test mode on the user's own test environment.
- **A flaky end-to-end test is fixed or removed,** not retried until green.
- **Accessible selectors first;** if an element can't be found by role and name, that may be an accessibility bug worth reporting.
- **Screenshots for review are evidence,** not assertions; visual comparison tests need a stable environment and an agreed threshold.

## Checklist
- [ ] Journeys chosen by user impact; edge cases pushed down.
- [ ] Target is local or an approved test environment.
- [ ] Each test seeds and isolates its own data.
- [ ] Selectors use roles, labels or text.
- [ ] No sleeps; waits are condition-based.
- [ ] Traces and screenshots kept on failure.
- [ ] New tests ran repeatedly without flaking.

## Anti-patterns
- **CSS-path selectors** (`div > div:nth-child(3)`) that break on any layout change.
- **`waitForTimeout(3000)`.**
- **Tests that depend on each other's data** or run order.
- **Logging in through a real identity provider** in tests.
- **End-to-end tests for every validation message.**

## Verification and evidence
- Record runs via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <e2e command>`.
- For stability, record the repeated run (for example `--repeat-each=20` in Playwright) as `--kind command` evidence.
- Attach screenshots for design or fidelity review as artifacts when the reviewer needs them.

## Example
Checkout end-to-end test: the test creates a user and a product through the API, signs in through the app's own form with the fixture password, adds the product, pays using the payment provider's documented test card in test mode on the local server, and asserts the "Order confirmed" heading and an order row via the API. It waits on the confirmation response, not a timer. Twenty repeated runs pass; a failure keeps a trace.

## Handoffs
- Test strategy and lower-level tests → `anvilos-quality:testing-qa`.
- Suite infrastructure and CI → `anvilos-quality:test-automation-engineering`.
- Accessibility issues found while selecting → `anvilos-quality:accessibility-audit`.
- Browser automation agent → `anvilos-integrations:browser-automation-specialist`.
