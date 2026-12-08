---
name: multi-tenant-saas-engineering
description: >-
  Builds multi-tenant SaaS: an isolation model chosen deliberately, tenant scoping enforced by construction and proven
  by cross-tenant tests, organisations, roles and invitations, subscriptions and entitlements, per-tenant limits, audited
  admin access, and tenant export and deletion. Use for SaaS platforms serving several customer organisations.
---

# Multi-Tenant SaaS Engineering

## Purpose
Serve many customer organisations from one system without any of them ever seeing another's data, and with plans, limits and administration that work at scale.

## When to use
- Building a SaaS product with organisations, workspaces or accounts.
- Adding subscriptions, plans, entitlements or usage limits.
- Reviewing tenant isolation, or adding admin or support tooling.
- Not for general authentication: use `anvilos-quality:security-engineering`. Not for payment provider mechanics: use `anvilos-domain-packs:ecommerce-engineering`.

## Method
1. **Choose the isolation model:** shared tables with a `tenant_id` (cheapest, needs strict enforcement), a schema per tenant, or a database per tenant (strongest, costliest). Record why.
2. **Enforce scoping by construction:** every tenant-owned table has `tenant_id`; queries go through a tenant-scoped repository or database row-level security; the tenant comes from the authenticated session, never from request input. With Postgres row-level security, set the tenant per transaction (`SET LOCAL app.tenant_id = …` or `set_config('app.tenant_id', $1, true)`), never per session, because pooled connections are reused across requests; connect as a role that does not own the tables (or use `FORCE ROW LEVEL SECURITY`) and has no `BYPASSRLS`.
3. **Prove isolation with tests:** for each tenant-owned resource, a test that tenant B can't list, read, update or delete tenant A's records, including through search, exports and background jobs, run through the connection pool with interleaved requests from both tenants.
4. **Model organisations and roles:** members, roles (owner, admin, member), invitations with expiry, and ownership transfer.
5. **Separate plans from code:** entitlements (features and limits per plan) checked through one function, so plan changes don't need code changes.
6. **Apply per-tenant limits:** rate limits, quotas and fair scheduling of background work, so one tenant can't slow down the rest.
7. **Audit admin access:** support impersonation only with a reason, time limit and audit log, visible to the tenant where appropriate.
8. **Handle the tenant lifecycle:** onboarding, plan changes, data export, cancellation, and deletion of all the tenant's data (including files, search indexes and backups on schedule).

## Decision rules
- **The tenant ID comes from the session,** not from a URL or body parameter the user controls.
- **A query without tenant scoping on a tenant-owned table is a critical finding.**
- **Caches, search indexes, file storage and queues are scoped too.**
- **Entitlement checks live in one place.**
- **Impersonation without an audit log is not allowed.**

## Checklist
- [ ] Isolation model chosen and recorded.
- [ ] Tenant scoping enforced by construction.
- [ ] Cross-tenant tests for every tenant-owned resource and path.
- [ ] Organisations, roles and invitations modelled.
- [ ] Entitlements checked through one function.
- [ ] Per-tenant limits in place.
- [ ] Audited impersonation; export and deletion paths exist.

## Anti-patterns
- **`WHERE tenant_id = ?` written by hand** in every query and forgotten once.
- **Taking `tenantId` from the request body.**
- **Shared cache keys** without the tenant.
- **`if (plan === 'pro')` scattered** through the code.
- **Support staff logging in as customers** with no trace.

## Verification and evidence
- Run cross-tenant isolation tests via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`; isolation gaps are security findings.
- Record the isolation decision as an artifact (`artifact add`, type `adr`).
- Tenant data deletion in production is a destructive operation that needs the user's explicit approval.

## Example
A project-management SaaS on shared tables: every table has `tenant_id`, Postgres row-level security reads `app.tenant_id`, which the API sets with `SET LOCAL` at the start of each transaction from the signed-in user's organisation; the app role doesn't own the tables and has no `BYPASSRLS`; and repositories never accept a tenant parameter. A test suite creates two organisations and, through the pool with interleaved requests, tries 40 cross-tenant reads and writes, including search and CSV export; all are denied. Plans define `max_projects` and `sso_enabled` in one entitlement table. Support impersonation needs a ticket number, expires after 30 minutes and appears in the customer's audit log.

## Handoffs
- Database policies and schema → `anvilos-engineering:database-engineering`.
- Access control and auth → `anvilos-quality:security-engineering`.
- Billing and payments → `anvilos-domain-packs:ecommerce-engineering`.
- Tenancy architecture review → `anvilos-domain-packs:saas-tenant-architect`.
