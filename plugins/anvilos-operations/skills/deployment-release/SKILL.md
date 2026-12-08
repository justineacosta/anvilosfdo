---
name: deployment-release
description: >-
  Executes deployments safely: environment promotion, pre-deploy checks, progressive rollout, health verification and
  rollback, with explicit per-environment approval for production. Use when deploying to staging or production, setting up
  a deploy process, or rolling back.
---

# Deployment and Release

## Purpose
Move a release into an environment without surprises: verified before, watched during, checked after, and reversible, with production changes only on explicit approval.

## When to use
- Deploying to any environment, especially production.
- Defining or improving the deploy process.
- Rolling back a bad release.
- Not for deciding whether a release is ready: use `anvilos-quality:release-quality-gates` and `anvilos-operations:release-management`.

## Method
1. **Confirm the gates:** readiness computed and release approved; for production, a separate operation approval for this exact target (`approve --op deploy --target production --statement "<user's words>"`). Without it, stop and ask.
2. **Pre-deploy checks:** the artifact being deployed is the one that was tested (same commit or build); configuration and secrets exist in the target; migrations are planned and compatible with both old and new code.
3. **Deploy to a lower environment first** (staging) and run smoke tests there.
4. **Roll out progressively** where the platform supports it (canary, percentage rollout or blue/green); otherwise deploy at a low-traffic time with someone watching.
5. **Verify health:** health checks, error rates, latency and key business metrics against the baseline; run production smoke tests.
6. **Decide:** continue the rollout, hold, or roll back, against thresholds agreed beforehand.
7. **Record** what was deployed, where, when, by whom, and the verification results.

## Decision rules
- **Never deploy to production without an operation approval for that target;** approvals never carry over to other targets.
- **Deploy the tested artifact;** don't rebuild between environments.
- **Database changes run before or after the code deploy** depending on compatibility (expand before the deploy, contract after).
- **Roll back on breached thresholds** rather than debugging live; investigate afterwards.
- **The PreToolUse guard asks before the sensitive commands it recognises** (common deploy, force-push and migration commands); it does not know every tool, so a missing prompt is not clearance: the operation approval is the control. When it asks, confirm only the exact operation intended.

## Checklist
- [ ] Release approved; production operation approval for this target recorded.
- [ ] Deployed artifact matches the tested one.
- [ ] Config and secrets present in the target; migrations compatible.
- [ ] Staging deploy and smoke tests passed.
- [ ] Progressive rollout or a watched deploy window.
- [ ] Health and business metrics checked against thresholds.
- [ ] Rollback path ready and tested.
- [ ] Deployment recorded with verification results.

## Anti-patterns
- **Deploying from a developer machine** with uncommitted changes.
- **Rebuilding for production** and shipping an untested artifact.
- **"It deployed, so it works"** without health checks.
- **Running a destructive migration in the same step** as the code that still needs the old schema.
- **Treating one environment's approval as valid for another.**

## Verification and evidence
- Record smoke tests and health checks via `anvilos-core:delivery-orchestrator`: `evidence run --kind test -- <smoke test command>` and `evidence record` (kind `manual`, gate `operational`) for metric checks.
- Production deploys need `approve --op deploy --target <environment> --statement "<user's words>"` before running the deploy command.
- Record a rollback as evidence with the reason and the restored version.

## Example
Deploying 1.4.0. The release is approved, and the user approves `--op deploy --target production`. The CI-built image for commit `a1b2c3` is promoted to staging, and the smoke suite passes. Production uses a 10% canary for 15 minutes with thresholds of error rate under 1% and p95 latency under 400 ms. The canary is healthy, so traffic goes to 100% and the production smoke tests pass. Recorded: version, image digest, time, approver and metrics.

## Handoffs
- Release planning and notes → `anvilos-operations:release-management`.
- Pipelines and infrastructure → `anvilos-operations:cloud-devops` (agent `anvilos-operations:devops-engineer`).
- Data changes → `anvilos-operations:database-migrations`.
- Incidents during rollout → `anvilos-operations:incident-response`.
