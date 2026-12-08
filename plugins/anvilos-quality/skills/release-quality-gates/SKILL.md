---
name: release-quality-gates
description: >-
  Decides whether a delivery is ready to release using the Anvilos quality gates and computed readiness: what each gate needs,
  what blocks versus warns, and how to clear blockers without weakening them. Use before release approval or when readiness
  is BLOCKED or NOT READY.
---

# Release Quality Gates

## Purpose
Give an honest, evidence-based answer to "is this ready?" and a short list of what must happen if it isn't.

## When to use
- Before asking for release approval.
- Readiness comes back BLOCKED or NOT READY and the blockers need working through.
- A user asks for a waiver.
- Not for running individual checks: use the gate's own skill (`anvilos-quality:testing-qa`, `anvilos-quality:security-engineering`, `anvilos-quality:accessibility-audit`, `anvilos-quality:code-review`).

## Method
1. **Compute readiness** via `anvilos-core:delivery-orchestrator`: `quality readiness`. Never answer Q08 by hand; the engine computes it.
2. **Read each required gate's status and reasons** (`quality evaluate`). The engine requires gates by delivery: requirements and tests always; build when the project has a build or typecheck script; code-review for standard and large; security for auth/api/backend/data/db layers or high risk; accessibility for frontend; docs for large; operational for release preparation or large; design-fidelity when a Claude Design canvas was handed off.
3. **Sort blockers:** FAILED gates (a real defect or negative review) first, then BLOCKED gates (missing or stale evidence), then stale approvals, unmitigated high/critical risks, and unfinished tasks.
4. **Clear each blocker at its source:** fix and re-run for failures; run or re-run the missing check for BLOCKED; re-approve stale gates with the user's words; mitigate or get an explicit decision on risks.
5. **Re-compute readiness** after changes; evidence goes stale when files change.
6. **Present the result:** status, remaining blockers, warnings, and what release approval does and does not authorise.

## Decision rules
- **Precedence:** BLOCKED (any FAILED gate, stale approval, or unmitigated high/critical risk) > NOT READY (missing evidence, unfinished tasks, missing approvals) > APPROVED WITH WARNINGS > APPROVED.
- **Stale evidence counts as missing:** a review or test run before the latest change to its files must be redone.
- **Waivers are the user's decision,** recorded with `approve --waiver <gate> --statement "<their words>"`; they turn BLOCKED/FAILED into PASS WITH WARNINGS. A security gate with open **critical** findings can't be waived.
- **Release approval is not deployment approval:** production deploys need a separate `approve --op deploy --target <environment> --statement "<user's words>"`.
- **Never weaken a check** (skip tests, lower thresholds, delete findings) to reach APPROVED.

## Checklist
- [ ] Readiness computed by the engine, not asserted.
- [ ] Every required gate PASS or PASS WITH WARNINGS.
- [ ] No stale approvals; no unmitigated high/critical risks.
- [ ] All tasks done or cancelled.
- [ ] Waivers, if any, carry the user's words.
- [ ] The user knows release approval doesn't deploy.

## Anti-patterns
- **"Tests passed yesterday"** after files changed: evidence is stale.
- **Waiving a gate because it's inconvenient** without telling the user what risk they accept.
- **Treating APPROVED WITH WARNINGS as APPROVED** without reading the warnings to the user.
- **Self-reviews to satisfy review gates:** the engine ignores reviews by the task owner.
- **Deploying on release approval.**

## Verification and evidence
- Compute and store readiness via `anvilos-core:delivery-orchestrator`: `quality readiness` (writes `reports/q08-readiness.md` and the computed Q08).
- Inspect gates: `quality evaluate [gate]`.
- Record waivers only with the user's words: `approve --waiver <gate> --statement "…"`.

## Example
Readiness: BLOCKED. Reasons: `code-review` FAILED (open high finding on input validation), `security` BLOCKED (review stale after a later edit), `design` approval stale (canvas changed). Plan: fix the validation and resolve the finding; re-run the security review on current files; show the user the canvas change and record the change request or decline; re-compute. Result: APPROVED WITH WARNINGS (one medium finding open), which is presented to the user before asking for release approval.

## Handoffs
- Failing tests → `anvilos-quality:testing-qa`; failing reviews → `anvilos-quality:code-review` or `anvilos-quality:security-engineering`.
- Operational readiness (rollback, monitoring, backups) → `anvilos-operations:release-management` (agent `anvilos-operations:release-manager`).
- Deployment after approval → `anvilos-operations:deployment-release`.
