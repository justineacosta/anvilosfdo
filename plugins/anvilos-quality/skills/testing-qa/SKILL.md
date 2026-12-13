---
name: testing-qa
description: >-
  Plans risk-based testing and builds the test infrastructure: the right layer per risk, deterministic tests, fixtures,
  isolated data, e2e harnesses, CI wiring, flake control, real runs recorded as evidence. Use for feature validation,
  regression protection, or setting up and repairing suites.
---

# Testing and QA

## Purpose
Turn requirements and risks into the smallest set of tests that would actually catch a defect, run them, and record the results so tasks complete only on passing, current evidence.

## When to use
- Also covers building and repairing test infrastructure: suite layout, fixtures and factories, isolated data, end-to-end harnesses, CI wiring, speed and flake control (merged from `test-automation-engineering` in 0.6.0): follow [references/test-automation-engineering.md](references/test-automation-engineering.md).
- Planning verification for a task or delivery (the Delivery Intelligence question Q07).
- A task's `verification` commands need writing or strengthening.
- A defect needs a reproducing test before it is fixed.
- Not for analysing what a change might break: use `anvilos-quality:regression-analysis`.

## Method
1. **List what must be true.** Take each requirement's acceptance criteria and each recorded risk; write them as observable behaviours.
2. **Choose a layer per behaviour** using the decision rules and [references/test-levels.md](references/test-levels.md).
3. **Write a coverage matrix:** behaviour → test(s) → layer → status. Include negative, boundary, permission and failure-path cases, not only the happy path.
4. **Write tests first where possible** (red → green): the test must fail for the right reason before the fix exists.
5. **Make tests deterministic:** control time, randomness and IDs; isolate external services with fakes or contract stubs; no order dependence; no sleeps for timing.
6. **Run focused tests, then the relevant broad suite.** Record each run as evidence.
7. **Report gaps honestly:** behaviours with no test, flaky tests, and environment limits.

## Decision rules
- **Pure logic → unit tests.** Fast, many, no I/O.
- **Persistence, queues, adapters → integration tests** against a real or containerised dependency where feasible.
- **Request/response shape, auth and errors → API or contract tests.**
- **UI behaviour and accessibility semantics → component tests;** keep end-to-end tests for a few critical journeys only.
- **A bug fix needs a regression test** at the lowest layer that reproduces it.
- **Do not chase coverage percentages;** a covered line without a meaningful assertion proves nothing.
- **Never weaken or delete a failing test** to make a task pass; fix the code or record a decision with the user.

## Checklist
- [ ] Every acceptance criterion maps to at least one test.
- [ ] Negative, boundary and permission cases are present for each changed entry point.
- [ ] A reproducing test exists for every fixed defect.
- [ ] Tests are deterministic (time, randomness, network controlled).
- [ ] Each task's `verification` commands run in CI or locally without manual steps.
- [ ] Results are recorded as evidence, including failures.
- [ ] Untested behaviours and flaky tests are listed.

## Anti-patterns
- **Testing implementation details** (private methods, exact call counts) instead of behaviour: tests break on refactors and miss real defects.
- **Mocking the thing under test:** mock collaborators, not the subject.
- **One giant end-to-end test** for everything: slow, flaky, and unclear when it fails.
- **Sleep-based waits:** wait on conditions instead.
- **Snapshot tests as the only assertion:** they record, they don't check intent.
- **"Tests pass locally"** without a recorded run: completion needs evidence on current files.

## Verification and evidence
- Run each verification command through the orchestrator so it is recorded: via `anvilos-core:delivery-orchestrator`, `evidence run --task <id> --kind test -- <command>`. A failing run is recorded too (it is not an engine error).
- `task complete` needs the task submitted for review first (`task submit <id> --result -`) and is refused until every verification command has passing evidence recorded after the last change to the task's owned files.
- The `tests` quality gate FAILS on any failing result and BLOCKS on missing or stale results.

## Example
Requirement: "a discount never makes the total negative". Matrix: unit tests for `total(10, 15, 0)` → `0` (boundary) and `total(100, 10, 5)` → `95`; an API test that a discount code over 100% returns 422; no end-to-end test (low journey risk). The unit test is written first, fails (`-5`), the fix clamps at zero, the test passes, and the run is recorded as `EV-007: executed-passed`.

## Handoffs
- Test infrastructure, CI wiring and flaky-test repair → agent `anvilos-quality:test-engineer`.
- Test strategy for a large delivery → agent `anvilos-quality:qa-architect`.
- What else a change could break → `anvilos-quality:regression-analysis`.
- Release readiness → `anvilos-quality:release-quality-gates`.
