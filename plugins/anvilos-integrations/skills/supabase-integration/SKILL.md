---
name: supabase-integration
description: >-
  Builds Supabase-backed apps safely: schema changes as migrations, row-level security enabled with tested policies on
  every exposed table, the service-role key kept server-side, Storage bucket policies, Auth configuration and Edge
  Functions that validate input and identity. Use when building or reviewing anything on Supabase.
---

# Supabase Integration

## Purpose
Use Supabase's database, Auth, Storage, Realtime and Edge Functions so that the public API key can be shipped to browsers without exposing anyone's data.

## When to use
- Creating or changing tables, policies, functions or buckets in a Supabase project.
- Wiring Supabase Auth, Storage or Realtime into an app.
- Reviewing a Supabase app's security.
- Not for general database modelling: use `anvilos-engineering:database-engineering`. Not for running migrations against a hosted project: that's a release step under `anvilos-operations:database-migrations`.

## Method
1. **Work locally first:** the Supabase CLI's local stack (`supabase start`) and migrations in `supabase/migrations`; no schema changes in the hosted dashboard.
2. **Enable row-level security on every table in an exposed schema** (`alter table … enable row level security`), then add policies for each operation (select, insert, update, delete) and role.
3. **Write policies from identity:** compare rows to `auth.uid()` (or a membership table for teams); use `with check` on insert and update so users can't write rows they couldn't read.
4. **Test policies as each role:** anonymous, a signed-in user, another user and an admin. Each test shows allowed and denied access.
5. **Keep keys in their place:** the anon (publishable) key in the client; the service-role (secret) key only on the server or in Edge Functions, never in a client bundle or a `NEXT_PUBLIC_`/`VITE_` variable.
6. **Storage:** private buckets by default, with policies on `storage.objects` by path or owner; signed URLs with short expiry for private files.
7. **Edge Functions:** verify the caller's JWT, validate input, and use the service role only for the specific privileged step.
8. **Auth:** configure redirect URLs, email confirmation and rate limits; never trust user-editable metadata for authorisation.

## Decision rules
- **A table without RLS in an exposed schema is a critical finding.**
- **`using (true)` on anything but deliberately public data is a finding.**
- **The service-role key bypasses RLS:** anywhere it can reach the client is a critical finding.
- **Authorisation reads from tables you control** (memberships, roles), not from `user_metadata`.
- **Hosted settings are external writes:** changing a hosted project's Auth settings, buckets, policies outside migrations or other configuration needs `approve --op external-write --target <env> --statement "<user's words>"` via `anvilos-core:delivery-orchestrator`; rotating keys needs `approve --op credential-change --target <env> --statement "<user's words>"`.
- **Hosted-project changes are releases:** applying migrations to staging or production needs `approve --op migration --target <env> --statement "<user's words>"` via `anvilos-core:delivery-orchestrator`.

## Checklist
- [ ] Schema changes are migrations, tested locally.
- [ ] RLS enabled on every exposed table, with policies per operation.
- [ ] Policy tests cover anonymous, owner, other user and admin.
- [ ] Service-role key server-side only.
- [ ] Buckets private by default with object policies.
- [ ] Edge Functions verify JWTs and validate input.
- [ ] Auth redirect URLs and rate limits configured.

## Anti-patterns
- **"We'll add RLS later."**
- **Policies that only cover `select`** and leave writes open.
- **The service-role key in a frontend environment variable.**
- **Public buckets for user uploads.**
- **Editing production tables in the dashboard.**

## Verification and evidence
- Run policy tests against the local stack via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>` (for example pgTAP or an API-level test suite).
- Record a check that every exposed table has RLS enabled (a query over `pg_tables` with `rowsecurity`) as `--kind command` evidence.
- RLS gaps are security findings for the `security` gate.

## Example
A notes app: `notes` gets RLS with four policies, each requiring `user_id = auth.uid()`, and inserts use `with check (user_id = auth.uid())`. Tests sign in as Alice and Bob: Bob can't read, update or delete Alice's notes, and can't insert a note with Alice's ID. Attachments go in a private `notes` bucket with object paths prefixed by the user's ID and matching policies. The service-role key is used only in an Edge Function that exports a user's data after verifying their JWT.

## Handoffs
- Data modelling → `anvilos-engineering:database-engineering`.
- Applying migrations to hosted projects → `anvilos-operations:database-migrations`.
- Security review → `anvilos-quality:security-engineering`.
- Supabase review agent → `anvilos-integrations:supabase-integration-specialist`.
