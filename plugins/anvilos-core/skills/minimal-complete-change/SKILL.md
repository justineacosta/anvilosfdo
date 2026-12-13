---
name: minimal-complete-change
description: >-
  Chooses the smallest change that fully solves the problem (tested, documented, safe) and records deliberate shortcuts
  as debt with an upgrade trigger. Use while planning or implementing any change.
---

# Minimal Complete Change

## Purpose
Deliver exactly what the requirement needs, completely: nothing speculative added, nothing essential left out, and every shortcut visible.

## When to use
- Planning or implementing any change, especially when tempted to generalise.
- Reviewing a diff that seems larger than its requirement.
- Taking a deliberate shortcut under time pressure.
- Not for deciding scope with the user: use `brainstorming` (installed, else `anvilos-core:engineering-methods`) or `anvilos-engineering:requirements-engineering`.

## Method
1. **Restate the requirement** and its acceptance criteria; the change ends where they end.
2. **Find the smallest complete change:** the fewest files and concepts that meet every criterion, including tests, error handling, docs and migration where needed. "Minimal" never means skipping those.
3. **Reuse before adding:** existing functions, components and patterns in the codebase come first.
4. **Refuse speculation:** no options, plugins, abstraction layers or configuration for needs nobody has stated (YAGNI); two similar cases can stay duplicated until a third arrives.
5. **Mark deliberate shortcuts** in code with a debt marker and an upgrade trigger: `// shortcut: in-memory cache, single instance only | upgrade when: we run more than one instance`.
6. **Check completeness:** tests prove the criteria, failure paths are handled, docs and changelog updated, and nothing half-done is left behind a flag without a ticket.
7. **Review the diff** for anything unrelated to the requirement and remove it.

## Decision rules
- **Complete beats small:** a smaller diff that skips tests or error handling is not minimal, it's unfinished.
- **Small beats clever:** prefer the obvious implementation a reviewer can verify.
- **A shortcut without a trigger is hidden debt;** every shortcut gets an observable condition for revisiting it.
- **Unrelated refactors go in their own change.**
- **Delete dead code you made dead;** leave other cleanup for its own task.

## Checklist
- [ ] Requirement and criteria restated.
- [ ] Every criterion met, with tests.
- [ ] Error handling, docs and migrations included where needed.
- [ ] No speculative options, layers or configuration.
- [ ] Shortcuts carry debt markers with upgrade triggers.
- [ ] Diff contains nothing unrelated.

## Anti-patterns
- **"While I'm here" refactors** mixed into a feature.
- **Generic frameworks** for one use case.
- **"TODO" comments** with no trigger or owner.
- **Skipping tests** to keep the diff small.
- **Feature flags left on forever** as a substitute for finishing.

## Verification and evidence
- List debt markers with `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" debt` (it reads `shortcut:` and `anvilos-debt:` markers and their `| upgrade when:` triggers); save a report with `debt --out <path>` when needed.
- The task's verification commands prove completeness: `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" evidence run --task <id> --kind test -- <command>`.
- Reviewers check the diff against the requirement and flag unrelated changes.

## Example
Requirement: "export orders as CSV". The tempting design is a pluggable exporter supporting CSV, Excel and JSON. The minimal complete change is one CSV endpoint using the existing query, RFC 4180 quoting, a test with commas and quotes in names, and a docs line. Large exports are a known limit: `// shortcut: builds the file in memory | upgrade when: an account has more than 50,000 orders`. `debt` lists it, so it isn't forgotten.

## Handoffs
- Scope questions → `brainstorming` (installed, else `anvilos-core:engineering-methods`).
- Test-first implementation → `test-driven-development` (installed, else `anvilos-core:engineering-methods`).
- Review against the requirement → `anvilos-quality:code-review`.
