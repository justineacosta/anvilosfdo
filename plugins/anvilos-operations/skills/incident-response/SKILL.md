---
name: incident-response
description: >-
  Runs an incident from detection to postmortem: set severity from user impact, keep a timestamped timeline, propose
  containment and recovery options with their risks (the user approves every production action), communicate status,
  verify recovery and write a blameless postmortem with follow-ups. Use when production or a critical service is
  degraded, down or compromised.
---

# Incident Response

## Purpose
Restore service safely and quickly, keep everyone informed, and learn enough from the incident that it doesn't happen the same way again.

## When to use
- Users are affected: errors, outages, data problems, a security compromise or a failed release.
- An alert or report suggests a critical service is degrading.
- Writing the postmortem after an incident.
- Not for planned releases and rollbacks without an incident: use `anvilos-operations:deployment-release`. Not for designing resilience in advance: use `anvilos-quality:reliability-review`.

## Method
1. **Assess and set severity** from evidence: who is affected, how many, which function, since when, and whether data or security is involved. For example, SEV1: core function down for many users or data at risk; SEV2: major degradation; SEV3: minor or partial.
2. **Start the timeline:** timestamped observations and actions, each with its source (alert, log, dashboard, person).
3. **Assign roles** for SEV1–2: an incident lead, someone investigating, someone communicating. In a small team one person may hold several, but say so.
4. **Find what changed:** recent deploys, configuration and flag changes, dependency or provider incidents, traffic changes.
5. **Contain first, diagnose second:** propose options with risks (roll back the last deploy, turn off a flag, scale, block abusive traffic, fail over). Every production action needs the user's explicit approval for that action, recorded via `anvilos-core:delivery-orchestrator` (`approve --op deploy|infra|destructive|external-write --target production --statement "<user's words>"`: a rollback is `deploy`, scaling or failover is `infra`, and changing a production feature flag or a provider setting is `external-write`).
6. **Communicate** on a regular cadence: impact, what's being done, next update time. No speculation about cause in public updates.
7. **Verify recovery** with the same signals that showed the problem (error rate, latency, synthetic checks), and watch for recurrence.
8. **Write a blameless postmortem** within a few days: summary, impact, timeline, contributing causes, what went well, what didn't, and follow-up actions with owners and dates.

## Decision rules
- **Mitigation beats root cause during the incident:** restore service first, then investigate.
- **Roll back when the last change is the likely cause** and rollback is safe; data migrations may not be reversible, so check before rolling back code that depends on them.
- **Security incidents preserve evidence:** don't wipe or rebuild compromised systems before logs and artifacts are kept; rotate exposed credentials with approval.
- **Every timeline entry has a source.** Guesses are labelled as hypotheses.
- **Postmortems name systems and decisions, not people to blame.**

## Checklist
- [ ] Severity set from user impact, with evidence.
- [ ] Timeline started and kept current, with sources.
- [ ] Recent changes checked.
- [ ] Containment options proposed with risks; each production action approved by the user.
- [ ] Status communicated on a stated cadence.
- [ ] Recovery verified with the original signals.
- [ ] Postmortem written with owned, dated follow-ups.

## Anti-patterns
- **Debugging in production** while users stay affected and a rollback is available.
- **Several people changing production at once** without a lead.
- **Declaring it fixed** without checking the signals.
- **Silent incidents:** no updates to users or stakeholders.
- **Postmortems that end at "human error".**

## Verification and evidence
- Record recovery checks via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind command -- <health or smoke check>`.
- Register the postmortem as an artifact (`artifact add`, type `retrospective` or `other`).
- Turn follow-ups into tasks or risks (`risk add`, probability and impact 1–5, with a mitigation and owner).

## Example
Checkout errors jump to 30% at 14:05. Evidence: a deploy at 14:01 and errors referencing a new tax client. Severity SEV1 (core function, many users). Options: roll back the deploy (low risk, no migration in it) or disable the tax feature flag (lower risk, keeps other fixes). The user approves turning off the flag at 14:12. Errors return to baseline by 14:15; monitoring for 30 minutes shows no recurrence. The postmortem finds the tax client had no timeout; follow-ups add a timeout, a fallback and an alert on tax-call latency.

## Handoffs
- Monitoring and alerting gaps → `anvilos-operations:observability-operations`.
- Rollbacks and hotfix releases → `anvilos-operations:deployment-release`.
- Security compromise → `anvilos-quality:security-engineering`.
- Bug diagnosis after recovery → `anvilos-core:systematic-debugging`.
- Incident coordination agent → `anvilos-operations:incident-commander`.
