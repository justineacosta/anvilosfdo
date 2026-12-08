---
name: maintenance-operations
description: >-
  Keeps a running system healthy over time: dependency and runtime upgrades, certificate and secret expiry, data retention
  and cleanup, capacity, technical debt with upgrade triggers, and scheduled checks. Use for maintenance deliveries, upgrade
  work, or setting up a recurring maintenance routine.
---

# Maintenance Operations

## Purpose
Prevent slow decay: outdated dependencies, expiring certificates, growing data and quiet debt, handled on a schedule instead of as emergencies.

## When to use
- Maintenance or dependency-upgrade deliveries.
- Setting up a recurring maintenance routine for a project.
- A runtime or framework version is reaching end of support.
- Not for a single vulnerable package: use `anvilos-quality:dependency-supply-chain`.

## Method
1. **Inventory what ages:** runtime and framework versions with end-of-support dates, dependencies, TLS certificates, API keys and secrets with expiry, third-party API versions, and data stores that grow.
2. **Check debt markers:** list `shortcut:` and `anvilos-debt:` markers (the `debt` command) and whether their upgrade triggers have been reached.
3. **Prioritise:** security and end-of-support first, then expiry dates, then capacity, then debt whose trigger fired.
4. **Plan upgrades in small steps:** one major upgrade per change, read changelogs, and run the full test suite.
5. **Data retention:** apply the project's retention rules (deletion or anonymisation of old records, log rotation), with backups considered.
6. **Capacity:** look at growth trends (storage, queue depth, database size) and act before limits.
7. **Schedule:** record what recurs (monthly dependency review, quarterly restore test, certificate checks) and who owns it.

## Decision rules
- **End-of-support runtimes are security issues,** not nice-to-haves.
- **Upgrade major versions one at a time** with full tests.
- **Every shortcut has an upgrade trigger;** when the trigger is reached, the debt becomes a task.
- **Retention deletes are destructive operations:** they need approval and a backup plan.
- **Automate reminders** for expiries rather than relying on memory.

## Checklist
- [ ] Runtime, framework and dependency versions inventoried with support dates.
- [ ] Certificates, secrets and API versions inventoried with expiry dates.
- [ ] Debt markers reviewed against their upgrade triggers.
- [ ] Upgrades planned one major at a time, with tests passing.
- [ ] Retention rules applied with approval for deletions.
- [ ] Capacity trends checked.
- [ ] Recurring tasks scheduled with owners.

## Anti-patterns
- **Upgrading everything at once** and not knowing what broke.
- **Waiting for the certificate to expire.**
- **Shortcuts without upgrade triggers.**
- **Deleting old data without a retention rule or backup.**
- **Maintenance only when something breaks.**

## Verification and evidence
- List debt via `anvilos-core:delivery-orchestrator`: `debt` (markers with their upgrade triggers).
- Record upgrade test runs: `evidence run --task <id> --kind test -- <command>`.
- Destructive cleanup needs `approve --op destructive --target <environment> --statement "<user's words>"`.

## Example
Quarterly maintenance: the runtime has 4 months of support left (plan: upgrade task this quarter), the TLS certificate expires in 21 days (auto-renewal confirmed by checking the renewal log), and two debt markers' triggers are reached ("upgrade when orders > 10k/day", now 12k). Those become tasks. The audit log table grew 40 GB; the retention rule (keep 13 months) is applied with approval after a backup.

## Handoffs
- Vulnerable dependencies → `anvilos-quality:dependency-supply-chain`.
- Infrastructure changes → `anvilos-operations:cloud-devops`.
- Data changes → `anvilos-operations:database-migrations`.
- Debt policy and markers → `anvilos-core:minimal-complete-change`.
