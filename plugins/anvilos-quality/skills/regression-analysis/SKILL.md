---
name: regression-analysis
description: >-
  Works out what a change could break beyond its own task (callers, shared modules, data, contracts, configuration) and
  which tests prove it still works, using the engine's impact facts. Use before approving a plan, after a risky change,
  and when picking the regression suite for release.
---

# Regression Analysis

## Purpose
Find the behaviour a change might break outside its intended scope, and make sure tests that would catch it exist and ran.

## When to use
- Planning a change to shared code, data shape, an API, configuration or a dependency.
- A task touched files outside its owned paths (the engine flags them on submit).
- Choosing which suites to run before release readiness.
- Not for the full answer to "what will be affected?" (Q03) at planning time: start with `anvilos-core:change-impact-analysis`, which this skill deepens with test selection.

## Method
1. **Get the facts.** Via `anvilos-core:delivery-orchestrator`, run `impact <changed paths or symbols> --write` for matched files, references (`git grep`), tests touching those files, owning tasks and requirements.
2. **Classify each reference:** direct caller, transitive caller, shared utility, data consumer (reads the same table or event), contract consumer (another service or client), or configuration.
3. **Name the behaviours at risk** for each consumer in one line ("cart total uses `price()`; discount rounding could change totals").
4. **Map behaviours to tests.** For each, find an existing test that would fail if the behaviour broke. Where none exists, add one, or record the gap as a risk.
5. **Pick the regression set:** the tests touching changed files, plus tests for each at-risk consumer, plus contract tests for changed interfaces.
6. **Run it and record evidence.** Compare with the last passing run when a result is surprising.
7. **Report:** at-risk behaviours, covering tests, new tests, uncovered gaps (as risks), and anything not checked.

## Decision rules
- **Text references are leads, not proof.** `impact` uses text matching; confirm real call paths by reading the code.
- **Changed public interfaces need consumer checks:** an API, event or schema change requires contract tests or explicit confirmation of every consumer.
- **Data changes are regressions too:** a new column default, nullable change or enum value can break readers that never import your code.
- **No covering test → a test or a risk,** never silence.
- **Scope creep signal:** edits outside owned paths need a decision (accept, revert, or change request), not a quiet merge.

## Checklist
- [ ] `impact` facts collected and written to the delivery's Q03 report.
- [ ] Every reference classified and confirmed by reading the code.
- [ ] Every at-risk behaviour mapped to a test, a new test, or a recorded risk.
- [ ] Interface or data changes have consumer or contract checks.
- [ ] The regression set ran, with results recorded as evidence.
- [ ] Out-of-scope edits resolved with the user.

## Anti-patterns
- **"I only changed one function"** without checking its callers.
- **Running only the new tests** for the change.
- **Treating every `git grep` hit as a real dependency** (or ignoring them all).
- **Updating snapshot or expected values to make tests pass** without confirming the new behaviour is intended.
- **Ignoring non-code consumers** such as reports, exports, analytics or other services reading the same data.

## Verification and evidence
- Collect impact facts via `anvilos-core:delivery-orchestrator`: `impact <targets> --write` (writes `reports/q03-impact.md`).
- Run the regression set via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- Record uncovered behaviour as a risk (`risk add`) with probability, impact and a mitigation.

## Example
A change rounds `price()` to two decimals. `impact src/price.js` finds `src/cart.js` and `src/invoice/export.js` plus `tests/price.test.js`. Reading the code shows the invoice export sums unrounded line prices, so totals could now differ by a cent. No test covers it. A test is added (`export totals equal the sum of rounded lines`), it fails, the export is fixed, and the regression set (`price`, `cart`, `export` tests) passes and is recorded.

## Handoffs
- Impact facts and the Q03 report → `anvilos-core:change-impact-analysis`.
- Writing the missing tests → `anvilos-quality:testing-qa`.
- Interface changes → `anvilos-engineering:api-contract-design` or `anvilos-engineering:data-contract-engineering`.
- Release decision → `anvilos-quality:release-quality-gates`.
