---
name: crm-cms-engineering
description: >-
  Builds CRM and CMS features: customer records and pipelines, content models with draft, review and publish states,
  role-based permissions, audit trails, previews, and sync with external CRM or CMS platforms with a clear source of
  truth. Use for CRM, CMS, customer portal and admin content work.
---

# CRM and CMS Engineering

## Purpose
Give teams accurate customer records and content they can safely edit, review and publish, with every change attributable and reversible.

## When to use
- Building customer, contact, company, deal or pipeline features.
- Building content types, editorial workflows, previews or publishing.
- Integrating an external CRM or headless CMS with the application.
- Not for marketing tracking and experiments: use `anvilos-domain-packs:growth-marketing-engineering`. Not for provider client mechanics: use `anvilos-integrations:external-service-integration`.

## Method
1. **Model the records or content types:** fields, types, required fields, relationships and lifecycle states (for example draft → in review → published → archived; lead → qualified → won/lost).
2. **Pick the source of truth per field** when an external platform is involved, and the sync direction (one-way, two-way with conflict rules).
3. **Define permissions by role:** who can view, edit, approve, publish and delete, enforced on the server.
4. **Keep an audit trail:** who changed what and when, with the previous value; content keeps versions that can be restored.
5. **Handle duplicates and merges** for customer records: matching rules, a merge that keeps history, and no silent overwrites.
6. **Make publishing safe:** previews of drafts, scheduled publishing, and cache invalidation of published pages.
7. **Sync reliably:** webhooks or incremental polling, idempotent upserts by external ID, retry and a reconciliation report.
8. **Respect personal data:** CRM records are personal data, with retention, export and deletion paths.

## Decision rules
- **One source of truth per field;** two-way sync without conflict rules corrupts data.
- **Deletes are soft first,** with a restore window, unless the user asks for erasure.
- **Permissions are server-side;** hidden buttons aren't security.
- **Published content changes go through the workflow,** even for admins, unless the user decides otherwise.
- **Bulk edits and imports** get a preview and an undo path.

## Checklist
- [ ] Records or content types modelled with lifecycle states.
- [ ] Source of truth and sync direction per field.
- [ ] Role permissions enforced on the server.
- [ ] Audit trail and versions with restore.
- [ ] Duplicate and merge handling.
- [ ] Preview, scheduling and cache invalidation.
- [ ] Sync idempotent with reconciliation; personal-data paths exist.

## Anti-patterns
- **Two systems both "owning" the same field.**
- **Editing published content in place** with no draft or history.
- **Merging duplicates by deleting one.**
- **Imports that overwrite good data** without a preview.
- **Admin pages protected only in the UI.**

## Verification and evidence
- Test permissions per role, workflow transitions and sync idempotency via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- Record the field mapping as an artifact (`artifact add`, type `other`) when an external platform is involved.
- Sync against a provider uses its sandbox; live CRM or CMS writes need the user's approval for that external write.

## Example
A blog on a headless CMS: posts have draft, in review and published states; authors edit drafts, editors approve and publish. The app caches published posts and invalidates them on the CMS's publish webhook, upserting by entry ID so repeated webhooks are harmless. Every edit is versioned, and an editor can restore yesterday's version. A test proves an author can't publish.

## Handoffs
- Field mapping and sync with providers → `anvilos-integrations:external-service-integration`.
- Webhooks → `anvilos-integrations:webhook-engineering`.
- Personal data → `anvilos-quality:privacy-data-governance`.
- CRM/CMS specialist agent → `anvilos-domain-packs:crm-cms-specialist`.
