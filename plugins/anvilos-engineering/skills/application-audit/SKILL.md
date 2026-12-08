---
name: application-audit
description: >-
  Assesses an existing application before changing it: structure and stack, how it builds, tests and deploys, risk hotspots,
  test gaps, security and data concerns, and technical debt, producing an evidence-backed discovery report. Use when joining
  an unfamiliar codebase, before a large change, or for a health check.
---

# Application Audit

## Purpose
Understand an existing system well enough to change it safely: what it is, how it runs, where it is fragile, and what to fix first, with every claim backed by something observed.

## When to use
- Starting work on an unfamiliar or inherited codebase.
- Before a large refactor, migration or redesign.
- A health check requested by a client or stakeholder.
- Not for analysing one specific change: use `anvilos-quality:regression-analysis` or `anvilos-core:change-impact-analysis`.

## Method
1. **Discover the project** via the orchestrator (`project discover`): stack markers, scripts (test, build, lint, typecheck), CI, test folders, workspaces, and which secret files exist (never read them).
2. **Run what exists:** install, build, tests and lint, recording the results. A project that doesn't build or test is the first finding.
3. **Map the structure:** entry points, main modules, data stores, external services, and how a request flows through.
4. **Find hotspots:** files changed most often (`git log` frequency), the largest or most complex modules, and areas with known bugs; cross-check with test coverage.
5. **Check fundamentals:** authentication and authorization approach, input validation, secrets handling, dependency age and advisories, error handling and logging, and personal data handling.
6. **Note debt with evidence:** dead code, duplicated logic, outdated dependencies, missing tests, and `shortcut:` or `anvilos-debt:` markers (the `debt` command lists them).
7. **Rank findings** by risk and by how much they block the planned work.
8. **Write the discovery report** with observations, evidence and recommendations.

## Decision rules
- **Observed beats assumed:** every finding cites a file, command output or log; label anything inferred.
- **"It doesn't build or test" outranks everything** except active security exposure.
- **Prioritise by the planned work:** fix what blocks or endangers the next change first; schedule the rest.
- **Never read secret files**; note their presence only.
- **No changes during an audit** unless the user asks; the audit informs a plan.

## Checklist
- [ ] Project discovery recorded.
- [ ] Build, tests and lint run, with results recorded.
- [ ] Structure and main flows mapped.
- [ ] Hotspots identified with evidence.
- [ ] Security, data and dependency fundamentals checked.
- [ ] Debt listed with evidence (including debt markers).
- [ ] Findings ranked; report written.

## Anti-patterns
- **Judging from the README** without running anything.
- **A list of everything wrong** with no priority.
- **Rewriting during the audit.**
- **Claims without evidence** ("the tests are flaky") that can't be checked.
- **Reading `.env` files** to "understand the config".

## Verification and evidence
- Discovery via `anvilos-core:delivery-orchestrator`: `project discover` (writes `.anvilos/project.json`).
- Record build, test and lint runs via `anvilos-core:delivery-orchestrator`: `evidence run --kind build|test|lint -- <command>` (attach to a task when one exists).
- List debt markers with `debt`; register the report via `artifact add` (type `discovery-report`).

## Example
Inherited shop backend. `project discover` finds Node, Express and Postgres, with `test` and `build` scripts and no CI. Build passes; 14 of 212 tests fail (recorded). Hotspot: `src/checkout.js` (changed in 40% of commits in the last 6 months, 900 lines, 30% covered). Fundamentals: an admin route lacks an authorization check (finding: high); three dependencies have advisories. Report ranks: fix the admin authorization, repair failing tests, add CI, then refactor checkout behind tests before the planned coupon feature.

## Handoffs
- Security findings → `anvilos-quality:security-engineering`.
- Dependency findings → `anvilos-quality:dependency-supply-chain`.
- Planning the follow-up work → `anvilos-core:delivery-orchestrator`.
- Reconnaissance agent → `anvilos-core:codebase-scout`.
