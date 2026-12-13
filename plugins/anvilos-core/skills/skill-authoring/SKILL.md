---
name: skill-authoring
description: >-
  Writes or revises an Anvilos skill: a precise trigger description, the 9-section standard, real engine commands across
  plugin boundaries, and references/ for detail. Use when creating or changing a skill.
---

# Skill Authoring

## Purpose
Capture procedural knowledge so a model can follow it to a correct, verified result, and so the skill activates when it should and not otherwise.

## When to use
- Adding a skill to an Anvilos plugin, or rewriting one.
- A skill activates too often, too rarely, or gives advice that has gone out of date.
- Not for agents (bounded workers): use `anvilos-core:agent-authoring`. Not for multi-phase coordination: use `anvilos-core:workflow-authoring`.

## Method
1. **Name the outcome:** what the skill produces and how anyone can tell it worked.
2. **Write the frontmatter:** `name` (matching the folder) and `description`: what it does, then "Use when…" with the concrete triggers. The description decides activation and loads into every session's skill listing, so make it specific and short: 300 characters or fewer (the validator warns above 300 and fails above 500). Put tables, examples and long procedures in `references/` and link them from the body.
3. **Write the 9 sections in order:** `## Purpose`, `## When to use` (including what it is not for and where to go instead), `## Method` (numbered steps), `## Decision rules`, `## Checklist`, `## Anti-patterns`, `## Verification and evidence`, `## Example` (one worked case with real values), `## Handoffs`.
4. **Methodology skills that duplicate a common plugin** (for example superpowers) use the fallback standard instead: Purpose, Fallback, Method, Checklist, Verification and evidence, Handoffs.
5. **Respect the plugin boundary for engine commands:**
   - non-core skills never write the engine path; they say "via `anvilos-core:delivery-orchestrator`" and give the bare command (`evidence run --task <id> --kind test -- <command>`);
   - core skills write `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" <command>`.
6. **Write commands in full:** sensitive operations always include `--target` and `--statement`; check each command against `plugins/anvilos-core/skills/delivery-orchestrator/references/cli.md`.
7. **Name only real capabilities** in handoffs, as `` `anvilos-<plugin>:<name>` ``.
8. **Move long detail to `references/`** (linked as `references/<file>.md`) only when it earns its place; keep the skill around 60–100 lines.

## Decision rules
- **Specific over general:** thresholds, commands and examples, not "follow best practices".
- **Safety rules are explicit:** production, destructive, credential, publishing and external-write actions always need the user's approval.
- **A skill never claims more than the engine does** (for example the guard recognises only some commands).
- **Every example uses believable values** and ends in a verifiable result.
- **Generated catalogs are regenerated, not edited.**

## Checklist
- [ ] Frontmatter `name` matches the folder; the description has clear triggers.
- [ ] The 9 sections (or the 6 fallback sections) present, in order.
- [ ] No template filler.
- [ ] Engine commands respect the plugin boundary and are written in full.
- [ ] Handoffs name existing capabilities; `references/` links resolve.
- [ ] Catalog and audit regenerated; validate and tests pass.

## Anti-patterns
- **Vague descriptions** ("helps with quality") that activate everywhere or nowhere.
- **Methods without verification steps.**
- **Non-core skills calling `engine/cli.mjs`**, which points at the wrong plugin once installed.
- **Inventing engine commands or flags.**
- **Huge skills** that bury the method in background reading.

## Verification and evidence
- `npm test` runs `anvilos-tests/skill-depth.test.mjs` (sections, boundary, full command forms, links, handoffs) and `npm run validate` checks frontmatter and engine references; inside a delivery, record them with `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" evidence run --task <id> --kind test -- npm test`.
- Regenerate with `npm run docs:catalog` and, in this repository, `node plugins/anvilos-core/engine/cli.mjs registry audit --out docs/anvilos/CAPABILITY-AUDIT.md` (an installed plugin's engine would scan its own copy instead).
- Run `claude plugin validate plugins/<plugin>` when the Claude CLI is available.

## Example
Adding a hypothetical license-compliance skill to anvilos-quality: description "Checks dependency licences against the project's allowed list… Use when adding dependencies or preparing a release." The Method lists the licence tools to try, the Verification section uses "via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind scan -- <licence command>`", and the Handoffs point to `anvilos-quality:dependency-supply-chain`. The depth test first fails because the skill wrote `engine/cli.mjs` directly; it is changed to the delegated form and passes.

## Handoffs
- Agents that use the skill → `anvilos-core:agent-authoring`.
- Packaging and plugin manifests → `anvilos-core:plugin-authoring`.
- Workflows that call skills → `anvilos-core:workflow-authoring`.
