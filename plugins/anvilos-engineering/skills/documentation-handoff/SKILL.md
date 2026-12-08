---
name: documentation-handoff
description: >-
  Writes documentation for a named audience (users, developers, operators, the next maintainer) that matches what the
  code actually does: setup, usage, API reference, architecture notes, runbooks and handoff summaries, with every
  command and example checked. Ends with a docs report. Use when substantial work needs documenting or handing over.
---

# Documentation and Handoff

## Purpose
Let the next reader (a user, a developer or whoever runs it in production) succeed without asking the author, using documents that are accurate today.

## When to use
- A feature, API, integration or service is finished and others will use, run or maintain it.
- A delivery ends and work is handed to another person or team.
- Existing docs are wrong, missing or out of date after a change.
- Not for release notes and changelogs on their own: use `anvilos-operations:release-management`. Not for requirements documents: use `anvilos-engineering:requirements-engineering`.

## Method
1. **Name the audience and their task:** "a new developer setting up locally", "an operator restoring from backup", "an API client integrating payments". One document, one primary audience.
2. **Inventory what exists** and what the change made stale; prefer updating an existing document over adding a new one.
3. **Outline by the reader's steps:** prerequisites, the shortest path to success, then reference detail and troubleshooting.
4. **Write from the code, not memory:** commands, flags, config names, endpoints and defaults are copied from the source and checked.
5. **Verify every example:** run commands where possible; otherwise compare them against the code and mark any that couldn't be run.
6. **Write the handoff summary** for delivery handoffs: what was built, where it lives, how to run and test it, known limitations, open risks, decisions and their reasons, and who to ask.
7. **Report:** documents updated, documents checked and left unchanged, and anything skipped with the reason.

## Decision rules
- **Accuracy beats completeness:** a short correct page is better than a long one with wrong commands.
- **Examples must run** as written, or be marked as not verified.
- **Explain why for decisions,** not only what; the next maintainer needs the reason to change it safely.
- **Generated reference docs** (API specs, catalogs) are regenerated from source, never hand-edited.
- **No secrets or real personal data** in examples; use placeholders.

## Checklist
- [ ] Audience and their task stated.
- [ ] Stale documents found and updated.
- [ ] Commands, config names and endpoints match the code.
- [ ] Examples verified or marked unverified.
- [ ] Handoff summary covers limitations, risks and decisions.
- [ ] Docs report lists updated, checked and skipped documents.

## Anti-patterns
- **Docs that describe the plan** instead of what was built.
- **Copy-pasted commands that no longer work.**
- **One giant README** for every audience.
- **"See the code"** as the only explanation of a non-obvious decision.
- **Hand-editing generated reference files.**

## Verification and evidence
- Record runnable examples via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind command -- <documented command>`.
- Record the documentation review for the `docs` gate as review evidence (`evidence record`, kind `review`).
- Register major documents as artifacts (`artifact add`, type `other`, or `architecture`, `adr` or `api-spec` where they fit).

## Example
After adding webhook support, the docs task names two audiences: integrators and operators. It updates the API reference (regenerated from the OpenAPI spec), adds "Receiving webhooks" with a verified signature-check example in two languages, and adds an operator runbook entry for replaying failed deliveries, with the replay command run against a local instance. The docs report lists 3 documents updated, the README checked and unchanged, and the SDK docs skipped because the SDK isn't released yet.

## Handoffs
- Release notes and changelog → `anvilos-operations:release-management`.
- API contracts → `anvilos-engineering:api-contract-design`.
- Runbooks for operations → `anvilos-operations:observability-operations`.
- Documentation writing agent → `anvilos-operations:documentation-specialist`.
