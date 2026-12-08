---
name: database-migrations
description: >-
  Plans and runs schema and data migrations safely: backward-compatible expand/contract steps, backfills, locking and
  duration risks, verified backups and restore, rollback or forward-recovery, with explicit approval per environment. Use for
  any change to a production database's schema or data.
---

# Database Migrations

## Purpose
Change a live database without downtime surprises or data loss: every step compatible with running code, every destructive step deliberate, recoverable and approved.

## When to use
- Adding, changing or removing tables, columns, indexes or constraints in a database that holds real data.
- Backfilling or transforming existing data.
- Data-layer deliveries (the engine then makes the recovery question, Q09, required).
- Not for designing the target schema: use `anvilos-engineering:database-engineering`.

## Method
1. **Classify each change:** additive (new table, nullable column, new index), transforming (backfill, type change) or destructive (drop, rename, tighten a constraint).
2. **Split breaking changes into expand → migrate → contract:**
   - **Expand:** add the new structure; old code keeps working.
   - **Migrate:** deploy code that writes both and still reads old; backfill existing rows in batches; then switch reads to new (or read new with a fallback to old).
   - **Contract:** after all code uses the new structure, remove the old in a later release.
3. **Check locking and duration:** large-table index builds, column rewrites and constraint validation can lock or take long. Use the database's online options (for example concurrent index creation) and batch backfills.
4. **Write the recovery plan (Q09):** a verified recent backup and restore procedure; a rollback script for reversible steps; forward-recovery for irreversible ones. State plainly which steps are not reversible.
5. **Rehearse** on a production-like copy and measure duration.
6. **Get approval per environment:** `approve --op migration --target <environment> --statement "<user's words>"`. The PreToolUse guard recognises only some migration tools (for example Prisma, Supabase and Rails), so a missing prompt is not clearance: the operation approval is the control.
7. **Run, verify and record:** run in the planned window, verify row counts and constraints, and watch application errors.

## Decision rules
- **No step may break the currently deployed code.**
- **Destructive changes never run in the same release** as the code change that stops using the old structure.
- **Backfills run in batches** with progress tracking and can be resumed.
- **"Reversible" must be demonstrated,** not assumed; the engine's recovery report refuses to assume reversibility.
- **Always have a tested restore** before destructive steps.

## Checklist
- [ ] Each change classified; breaking changes split into expand/migrate/contract.
- [ ] Locking and duration assessed; online options used for large tables.
- [ ] Backfills batched and resumable.
- [ ] Recovery plan written (backup, restore, rollback or forward-recovery); irreversible steps named.
- [ ] Rehearsed on production-like data with measured duration.
- [ ] Operation approval recorded for the target environment.
- [ ] Post-run verification recorded.

## Anti-patterns
- **Renaming a column in one step** while old code still reads it.
- **`ALTER TABLE` on a huge table** during peak traffic.
- **One giant backfill transaction.**
- **"We have backups"** without ever restoring one.
- **Running migrations automatically on application start** in production without review.

## Verification and evidence
- Answer Q09 with the recovery plan via `anvilos-core:delivery-orchestrator` (`report render q09`, then `contract answer q09 --status answered --report reports/q09-recovery.md`).
- Record the rehearsal and the production run via `anvilos-core:delivery-orchestrator`: `evidence run --kind command -- <migration command>` (and verification queries), plus `evidence record` (kind `manual`, gate `operational`) for restore tests.
- Production: `approve --op migration --target production --statement "<user's words>"` before running.

## Example
Split `users.name` into `first_name` and `last_name`. Release 1 (expand): add both nullable columns; code writes all three and reads the old one. A backfill splits names in batches of 5,000. Release 2: code reads the new columns. Release 3 (contract): drop `name`, irreversible, so a verified backup is taken and restore-tested first, and the user approves `--op migration --target production` for that step specifically.

## Handoffs
- Schema design → `anvilos-engineering:database-engineering`.
- Coordinating with code deploys → `anvilos-operations:deployment-release`.
- Independent review → agent `anvilos-operations:migration-reviewer`.
