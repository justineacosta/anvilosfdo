---
name: code-review
description: >-
  Independent review of a change against its task and requirements: correctness, regressions, security, data integrity and
  maintainability, with calibrated severities and findings recorded as code-review evidence. Use for every implementation task
  in standard and large deliveries and before merging.
---

# Code Review

## Purpose
Catch defects the author can't see, with specific, actionable findings, and record the review so the `code-review` gate counts only independent, current reviews.

## When to use
- An implementation task is submitted for review (standard and large deliveries require the code-review gate).
- A pull request is ready to merge.
- Not for security-only review of risky areas: add `anvilos-quality:security-engineering`.
- Never review a task you own; the engine ignores reviews by the task owner.

## Method
1. **Read the contract first:** the task's acceptance criteria, linked requirements, owned paths and the approved scope.
2. **Read the whole diff,** then the surrounding code needed to understand it (callers, data models, tests).
3. **Correctness:** does it do what the acceptance criteria say, including edge cases (empty, null, max size, concurrency, time zones, retries)?
4. **Regressions:** does it change behaviour for existing callers or data? Are interfaces, schemas or defaults changed without consumers being handled?
5. **Security and data integrity:** inputs validated, authorization enforced, no secrets, transactions where multiple writes must succeed together, migrations safe.
6. **Tests:** do tests assert the behaviour (not the implementation), include failure paths, and fail without the change?
7. **Maintainability:** clear names, no dead code, consistent with project conventions, no unnecessary abstraction.
8. **Scope:** edits outside owned paths or beyond the task are flagged, not silently accepted.
9. **Write findings** with severity, `file:line`, why it matters, and a concrete fix; separate confirmed defects from questions.

## Decision rules
- **Severity is about impact, not effort:** *critical* = data loss, security breach, or the main path broken; *high* = a likely defect or a regression in a common path; *medium* = an edge-case defect or a missing important test; *low* = clarity or minor maintainability; *info* = suggestion.
- **Open critical/high findings fail the gate;** medium findings warn.
- **Result:** `approved` (no blocking findings), `changes-requested` (blocking findings), or `reviewed` (informational). Negative results make the gate FAILED until resolved.
- **Don't pad:** a clean review is a valid result; list what you checked.
- **Style-only issues are low severity at most** unless they hide a defect.

## Checklist
- [ ] Acceptance criteria met, including edge cases.
- [ ] No unhandled regressions for existing callers or data.
- [ ] Inputs, authorization, secrets and transactions checked.
- [ ] Tests assert behaviour and cover failure paths.
- [ ] No out-of-scope edits left unresolved.
- [ ] Every finding has severity, location and a fix.
- [ ] Checks not performed are stated.

## Anti-patterns
- **Rubber-stamping** ("LGTM") without reading the tests.
- **Reviewing only the diff lines** and missing broken callers.
- **Inflating severities** to force a rewrite, or deflating them to avoid friction.
- **Vague findings** ("this could be cleaner") with no location or fix.
- **Fixing the code yourself during review** unless the task grants you implementation scope.

## Verification and evidence
- Optionally run the task's verification commands to confirm results: via `anvilos-core:delivery-orchestrator`, `evidence run --task <id> --kind test -- <command>`.
- Record the review via `anvilos-core:delivery-orchestrator`: `evidence record` with `kind: "review"`, `gate: "code-review"`, `producedBy` = the reviewer, `relatesTo` = the reviewed task ids, `result`, and `findings[]` (title, severity, status `open`, evidence, recommendation). Reviews are fingerprinted over the task's owned files and go stale when those files change.
- Resolve findings after fixes with `evidence finding <EV-id> <finding-id> --status resolved`.

## Example
Task T-004 adds CSV export. The review finds that the export streams rows without escaping commas and quotes (*high*, `src/export/csv.ts:18`, "use the CSV library's quoting or escape per RFC 4180"), and that the test checks only the header row (*medium*, add a row with a comma and a quote). Result `changes-requested`. After the fix, a re-review on the new files records `approved`, and both findings are resolved.

## Handoffs
- Independent reviewer → agent `anvilos-quality:code-reviewer`.
- Security-sensitive areas → `anvilos-quality:security-engineering`.
- Wider regression risk → `anvilos-quality:regression-analysis`.
- Missing or weak tests → `anvilos-quality:testing-qa`.
