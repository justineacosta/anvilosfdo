---
name: database-engineering
description: >-
  Designs and changes data models and queries: entities, keys and constraints, indexes, transactions and isolation, and
  query performance, handing schema changes to safe migrations. Use when adding or changing tables, collections, relations
  or important queries.
---

# Database Engineering

## Purpose
Store data so it stays correct under concurrent use and fast for the queries that matter, with integrity enforced by the database where possible.

## When to use
- New entities or relationships; changes to columns, types or constraints.
- A slow or important query; contention or deadlocks.
- Multi-step writes that must succeed or fail together.
- Not for running the change in production: use `anvilos-operations:database-migrations`.

## Method
1. **Model from the domain:** entities, their identifiers, relationships and cardinality, and which component owns each entity.
2. **Enforce integrity in the schema:** primary keys, foreign keys, NOT NULL, UNIQUE and CHECK constraints for rules that must always hold.
3. **Design for the real queries:** list the top read and write patterns with expected volume; add indexes that serve them (and only them).
4. **Choose types carefully:** exact decimals for money, time zones stored as UTC timestamps, bounded strings where it matters, enums or reference tables for fixed sets.
5. **Define transaction boundaries** for multi-row or multi-table writes; pick the isolation level the invariants need.
6. **Plan the change as a migration** that existing data and running code can survive (see decision rules).
7. **Check query plans** for the important queries on realistic data sizes.
8. **Protect personal data:** minimise columns, decide retention and deletion, and restrict access.

## Decision rules
- **If a rule must always be true, the database enforces it** (constraint), not only the application.
- **Every foreign key used in joins or filters gets an index;** composite indexes follow the query's equality-then-range column order.
- **Money is never a float.**
- **Schema changes that break running code use expand → migrate → contract:** add the new shape, backfill and dual-write, switch readers, then remove the old shape later.
- **Avoid N+1 queries:** fetch related rows in one query or a batched query.
- **Soft delete only when there is a reason** (audit, undo); otherwise delete and respect retention rules.

## Checklist
- [ ] Entities, keys and ownership defined.
- [ ] Integrity rules enforced with constraints.
- [ ] Indexes justified by named queries; no duplicates.
- [ ] Correct types for money, time and enums.
- [ ] Transactions wrap multi-step writes.
- [ ] Migration plan is backward compatible (expand/contract).
- [ ] Query plans checked for important queries.
- [ ] Personal data minimised with retention defined.

## Anti-patterns
- **Validation only in application code** for invariants.
- **Indexing every column** "just in case".
- **Renaming or dropping a column in one step** while old code still runs.
- **Long transactions** that hold locks across network calls.
- **Storing comma-separated lists** instead of a relation.

## Verification and evidence
- Run schema and repository tests via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- Record query-plan checks or performance measurements as evidence (`evidence record`, kind `manual`, with the plan output summarised).
- Data-layer deliveries make Q09 (recovery) required; hand the migration to `anvilos-operations:database-migrations`.

## Example
Orders need a status history. Model: `order_status_events(id, order_id FK → orders.id, status CHECK IN (...), occurred_at timestamptz NOT NULL)`, index `(order_id, occurred_at)` for "latest status per order". Writing a status change inserts the event and updates `orders.status` in one transaction. The new table is additive, so the migration is a single safe step; a backfill creates one event per existing order.

## Handoffs
- Production migration and rollback → `anvilos-operations:database-migrations` (agent `anvilos-operations:migration-reviewer`).
- Shared data contracts → `anvilos-engineering:data-contract-engineering`.
- Privacy and retention → `anvilos-quality:privacy-data-governance`.
- Independent review → agent `anvilos-engineering:database-architect`.
