---
name: privacy-data-governance
description: >-
  Maps the personal data a change collects, stores, logs or shares, then checks purpose, minimisation, consent where
  required, access, retention, deletion, export and third-party transfers. Flags issues for the user's counsel rather
  than giving legal advice. Use whenever a change touches personal, customer, employee or sensitive data.
---

# Privacy and Data Governance

## Purpose
Know what personal data the system handles and why, collect no more than needed, keep it no longer than needed, and make sure people's data can be found, exported and deleted.

## When to use
- A feature adds a field, form, event, log line, export or integration that carries personal data.
- Data is sent to a third party (analytics, email, payments, AI providers, support tools).
- Retention, deletion or data-subject requests (access, export, erasure) need implementing.
- Not for access-control and vulnerability work in general: use `anvilos-quality:security-engineering`. This skill is not legal advice; legal questions go to the user's counsel.

## Method
1. **Inventory the data:** for each field, record the category (contact, identifier, financial, health, location, children's, credentials, free text that may hold anything), its source, where it's stored, who can access it and where it flows.
2. **State the purpose** for each field in one line, and the basis the user has told you applies (consent, contract, legitimate interest, legal obligation). Don't decide the legal basis yourself.
3. **Minimise:** drop fields with no purpose; prefer coarse values (year, not birth date; region, not address) and pseudonymous identifiers.
4. **Check consent and notices** where law or project policy requires them (if unsure, ask the user and default to asking for consent first): no tracking or marketing before consent, and a record of what was agreed and when.
5. **Check access:** least privilege, admin access audited, no personal data in URLs, and none in logs, error reports or analytics properties.
6. **Set retention and deletion:** a retention period per category, an automated deletion or anonymisation job, and deletion that reaches backups, search indexes, caches and third parties within a stated time.
7. **Support data-subject requests:** find all of one person's data by a stable identifier; export it in a readable format; delete or anonymise it.
8. **Review transfers:** each processor, what it receives, its region, and whether a data-processing agreement is in place (ask the user).

## Decision rules
- **No purpose, no field.**
- **Logs are data stores:** personal data in logs inherits the strictest retention and access rules, so keep it out.
- **Sensitive categories** (health, biometrics, children's data, precise location, government identifiers) need the user's explicit decision and counsel's input before collection.
- **Deletion must be real:** soft-delete flags alone don't meet an erasure request unless the data is also removed or anonymised on schedule.
- **Test data is never production personal data;** use generated fixtures.

## Checklist
- [ ] Data inventory covers every new or changed field and flow.
- [ ] Each field has a stated purpose; unneeded fields removed.
- [ ] Consent and notices handled where the user says they apply.
- [ ] No personal data in URLs, logs, error reports or analytics.
- [ ] Retention periods and a deletion mechanism exist and are tested.
- [ ] Export and erasure work end to end for one test person.
- [ ] Third-party transfers listed, with agreement status confirmed by the user.

## Anti-patterns
- **"Collect now, decide later"** fields.
- **Free-text fields** that quietly fill with sensitive data and are never reviewed.
- **Emails or IDs as URL parameters,** or full request bodies in logs.
- **Deleting from the main table only,** leaving copies in backups, search and third parties.
- **Giving legal conclusions** instead of flagging the question for counsel.

## Verification and evidence
- Record the review via `anvilos-core:delivery-orchestrator` as review evidence for the `security` gate (`evidence record` with kind `review`, findings with severity).
- Run the deletion and export tests with `evidence run --task <id> --kind test -- <command>`.
- Register the data inventory as an artifact (`artifact add`, type `security-report` or `other`); open legal questions go in the report as assumptions for the user's counsel.

## Example
A new referral feature stores the friend's name, email and a free-text message, and sends an event to analytics. Review: the message has no purpose beyond the email itself, so it is dropped; the analytics event carried the friend's email, so it now sends a hashed referral ID; unaccepted referrals are deleted after 30 days by a scheduled job, with a test; erasure of the referrer also deletes their pending referrals. The user confirms the email provider has a data-processing agreement.

## Handoffs
- Access control and secrets → `anvilos-quality:security-engineering`.
- Schema and deletion jobs → `anvilos-engineering:database-engineering`.
- Tracking and consent in growth features → `anvilos-domain-packs:growth-marketing-engineering`.
- Independent privacy review → `anvilos-quality:privacy-reviewer`.
