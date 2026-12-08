---
name: test-automation-engineering
description: >-
  Builds and repairs the test infrastructure itself: suite layout, fixtures and factories, isolated test data and
  environments, end-to-end harnesses, CI wiring, speed and flake control. Use when setting up automated testing,
  when the suite is slow or flaky, or when tests are hard to write.
---

# Test Automation Engineering

## Purpose
Make tests cheap to write, fast to run and trustworthy: when the suite is green the code works, and when it's red there is a real problem.

## When to use
- A project has no automated tests or no CI test run yet.
- The suite is slow, flaky, order-dependent or hard to extend.
- End-to-end, contract or integration test harnesses need setting up.
- Not for deciding what to test for a feature: use `anvilos-quality:testing-qa`. Not for writing one feature's tests test-first: use `anvilos-core:test-driven-development`.

## Method
1. **Survey what exists:** test runner, layout, how tests get data and services, run time per layer, and the flake history (CI reruns, skipped tests).
2. **Set the shape:** many fast unit tests, fewer integration tests against real dependencies (a test database or container), and a thin end-to-end layer for critical journeys.
3. **Make data deterministic:** factories or builders with sensible defaults; each test creates what it needs; no shared mutable fixtures; fixed clocks, seeds and time zones.
4. **Isolate environments:** a database per test run or a transaction rolled back per test; containers or local emulators for services; network calls to third parties stubbed at the boundary or recorded.
5. **Wire CI:** one command that runs locally and in CI, a fast job on every pull request, and slower suites where they add value; test reports and failure artifacts (logs, traces, screenshots) kept.
6. **Control flakes:** reproduce with repeated runs; fix the cause (waits for conditions instead of sleeps, unique data, isolated state); quarantine with an owner and a deadline only when a fix can't land right away.
7. **Keep it fast:** parallelise safe tests, avoid repeated expensive setup, and track suite time.

## Decision rules
- **A flaky test is a bug** in the test or the code; never "retry until green" as policy.
- **Real dependencies where they're cheap** (databases in containers); stubs only at boundaries you don't own.
- **Tests must not depend on order** or on other tests' data.
- **No sleeps:** wait on a condition with a timeout.
- **Never point tests at production** systems or real user data.
- **Coverage is a signal, not a goal:** untested critical paths matter more than the percentage.

## Checklist
- [ ] One command runs the suite locally and in CI.
- [ ] Test data comes from factories; no shared mutable fixtures.
- [ ] Clocks, randomness and time zones are controlled.
- [ ] External services are isolated or emulated.
- [ ] Failures leave logs, traces or screenshots.
- [ ] Known flakes have an owner and a fix date, or are fixed.
- [ ] Suite time is known and acceptable.

## Anti-patterns
- **`sleep(2000)`** to wait for asynchronous work.
- **A shared seeded database** that tests mutate.
- **Mocking the code under test** so the test proves nothing.
- **Automatic retries** hiding real failures.
- **End-to-end tests for every edge case** instead of fast lower-level tests.

## Verification and evidence
- Record the suite run via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- For flake fixes, record repeated runs (for example the test run 50 times) as `--kind command` evidence.
- CI changes are verified by a CI run on the pull request; report its result as observed, not assumed.

## Example
An API suite fails about one run in ten. Repeating it 100 times locally reproduces two flakes: tests share a seeded user whose email another test changes, and an email test sleeps 1 s waiting for a background job. Fixes: a user factory that creates a unique user per test, and waiting on the job's completion with a 5 s timeout. 100 repeated runs pass, and suite time drops from 6 minutes to 4 because the sleeps are gone.

## Handoffs
- What to test for a feature → `anvilos-quality:testing-qa`.
- End-to-end browser tests → `anvilos-integrations:browser-automation`.
- Integration and contract tests with providers → `anvilos-integrations:integration-testing`.
- CI pipelines → `anvilos-operations:cloud-devops`.
- Test implementation agent → `anvilos-quality:test-engineer`.
