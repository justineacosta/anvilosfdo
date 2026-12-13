---
name: release-management
description: >-
  Plans and runs releases: scope, versioning, notes, readiness (rollback, monitoring, backups), go/no-go, then
  promotion, progressive rollout, health checks and rollback, with approval per environment for production. Use for
  release prep and deployments.
---

# Release Management

## Purpose
Ship a known set of changes in a predictable way: versioned, documented, with a tested way back, people informed, and the operational quality gate backed by evidence.

## When to use
- Also covers executing deployments: environment promotion, pre-deploy checks, progressive rollout, health verification and rollback, with explicit per-environment approval for production (merged from `deployment-release` in 0.6.0): follow [references/deployment-release.md](references/deployment-release.md).
- Release-preparation deliveries, or large deliveries (the engine requires the `operational` gate for both).
- Before asking for release approval on any delivery that reaches users.
- Coordinating several changes into one version.

## Method
1. **Freeze the scope:** list what is in the release (tasks, changes, requirements) and what isn't; confirm every included task is done.
2. **Version it** following the project's scheme (for example semantic versioning: major for breaking, minor for features, patch for fixes).
3. **Write release notes** for the audience: user-visible changes, breaking changes with migration steps, known issues.
4. **Check operational readiness:**
   - **Rollback:** how to return to the previous version, how long it takes, and whether data changes are reversible.
   - **Monitoring:** which dashboards and alerts will show a problem, and who watches them after release.
   - **Backups:** a recent, restorable backup when data changes.
   - **Runbook:** steps for the deployer and for common failures.
5. **Compute readiness** and work through blockers (`anvilos-quality:release-quality-gates`).
6. **Go/no-go:** present readiness, risks and the rollback plan; get release approval in the user's words.
7. **Communicate:** who needs to know (support, users, stakeholders), when, and through which channel.
8. **After release:** watch the agreed signals for the agreed window; record the outcome.

## Decision rules
- **No rollback plan, no release.** If a change can't be rolled back (for example a destructive migration), say so explicitly and plan forward-recovery instead.
- **Breaking changes are called out first** in release notes, with migration steps.
- **Release approval is not deployment approval:** production deploys need `approve --op deploy --target <environment> --statement "<user's words>"`.
- **Prefer small, frequent releases** over large batches; split when the risk list grows.
- **Release outside business hours only with someone on watch.**

## Checklist
- [ ] Scope frozen; all included tasks done.
- [ ] Version chosen per the project's scheme.
- [ ] Release notes written, breaking changes first.
- [ ] Rollback plan with time estimate; data reversibility stated.
- [ ] Monitoring and alerting identified, with an owner after release.
- [ ] Backup verified restorable when data changes.
- [ ] Runbook available.
- [ ] Readiness computed; release approved in the user's words.
- [ ] Communication plan ready.

## Anti-patterns
- **"We'll roll forward if it breaks"** with no tested plan.
- **Release notes as a commit log dump.**
- **Shipping on a Friday evening with nobody watching.**
- **Treating release approval as permission to deploy to production.**
- **Bundling unrelated risky changes** into one release.

## Verification and evidence
- Record operational readiness via `anvilos-core:delivery-orchestrator`: `evidence record` with `kind: "review"` or `"manual"`, `gate: "operational"`, summarising rollback, monitoring, backup and runbook.
- Compute readiness: `quality readiness`; request `approve release --statement "<user's words>"`.
- Register release notes via `artifact add` (type `release-report`).

## Example
Release 1.4.0 (minor: CSV export and coupon codes; no breaking changes). Rollback: redeploy 1.3.2 (about 5 minutes); the coupon migration is additive, so the old version ignores the new table. Monitoring: error-rate and checkout-conversion dashboards with an alert at a 2% error rate, watched by the on-call engineer for 2 hours. Backup: last night's snapshot restore-tested. Readiness: APPROVED WITH WARNINGS (one medium finding); the user approves the release, and production deploy is approved separately.

## Handoffs
- Readiness and gates → `anvilos-quality:release-quality-gates`.
- Data changes → `anvilos-operations:database-migrations`.
- Release agent → `anvilos-operations:release-manager`.
