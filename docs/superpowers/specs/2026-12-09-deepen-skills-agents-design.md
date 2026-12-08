# Deepen skills and agents: design

- **Status:** approved by the user on 2026-12-09
- **Date:** 2026-12-09
- **Target versions:** 0.4.0 (batch 1), 0.4.1 (batch 2), 0.4.2 (batch 3)

## 1. Intent and why

The orchestrator core is solid, but the specialist layer it routes to is thin:
- 80 of the 98 skills are still generic template text ("Use this capability only when its outcome is relevant…", "Inputs to establish…"), about 57 lines each, with no domain method;
- 41 of the 57 agents lack the full contract that the 16 orchestrator-routed agents have.

When the orchestrator hands work to, say, `security-engineering` or `frontend-engineer`, the quality of that work depends on these files. This project replaces the boilerplate with real, checkable method, so the specialists are as dependable as the core.

## 2. Goals, non-goals, anti-goals

**Goals**
- Rewrite every template skill to one standard: method, decision rules, checklist, anti-patterns, verification and evidence, and an example, with `references/` for longer detail.
- Turn the methodology skills that duplicate superpowers into concise, correct **fallbacks**.
- Give all 57 agents the full contract and least-privilege tools, and have the validator enforce it for every agent.
- Make template text impossible to reintroduce (a structural test).

**Non-goals**
- No engine changes, and no new skills or agents. Counts stay at 98 skills and 57 agents.
- No change to routing data, except where a skill's description becomes more precise.

**Anti-goals**
- Wrong advice. A confident but incorrect method is worse than generic text; accuracy beats length.
- Bloat. SKILL.md stays concise (about 120–200 lines); detail goes to `references/`.
- Skills outside anvilos-core calling `engine/cli.mjs` directly (plugin boundary).

## 3. Decisions made with the user

| Topic | Decision |
|---|---|
| Batching | **Routed skills first, then the rest.** Batch 1: the 32 skills `routing.json` references. Batch 2: the remaining core, engineering, quality, operations and integrations template skills. Batch 3: the 22 SEO skills. One PR each, with CI. |
| Skill content | **All four standards:** concrete method with decision rules; checklist and anti-patterns; verification commands and evidence; a worked example, with longer detail in `references/`. |
| Methodology duplicates | **Concise fallbacks.** A short, correct method, stating that an installed equivalent (for example superpowers) is preferred. |
| Agents | **Full contracts for all**, with **validator enforcement** for every agent. |
| Versions | **0.4.0** after batch 1, then **0.4.1** and **0.4.2**. |
| Quality checks | **A structural test** and **a fresh reviewer agent per batch** for accuracy and domain correctness. |
| Authoring | **Written by me** for consistency, grounded in each plugin's existing references, agents and the engine's evidence commands. |

## 4. Approaches

| Approach | Trade-off | Decision |
|---|---|---|
| Rewrite in place to one section standard, enforced by a test | One pass per skill; the test stops regressions; consistent across plugins | **Chosen** |
| Generate skills from a shared template plus per-domain data files | Uniform but shallow; domain method doesn't fit a data template | Rejected |
| Replace skills by pointing to external skill packs | Less to maintain, but Anvilos stops being self-contained and routing breaks when packs are absent | Rejected |

## 5. Design

### 5.1 The skill standard (non-fallback skills)

Frontmatter keeps `name`, plus a **specific** `description`: what it does and when to use it, with concrete triggers.

Sections, in order:
1. `## Purpose`: one or two sentences.
2. `## When to use`: concrete triggers, and when **not** to use it (with the better skill named).
3. `## Method`: numbered, domain-specific steps (what to inspect, in what order, what to produce).
4. `## Decision rules`: when to choose what (for example the API style, index type or test layer), stated as rules.
5. `## Checklist`: items a reviewer or quality gate can cite.
6. `## Anti-patterns`: common mistakes, each with the better alternative.
7. `## Verification and evidence`: what to actually run (tests, linters, scanners, type checks), and how it becomes Anvilos evidence. Outside anvilos-core, that means "via the `anvilos-core:delivery-orchestrator` skill: `evidence run --task <id> -- <command>`". Inside anvilos-core, the engine command form.
8. `## Example`: a short, realistic case (input, then decision, then output).
9. `## Handoffs`: kept, naming the follow-up skills or agents by qualified name.

Detail longer than the section limits goes to `skills/<name>/references/*.md`, linked from the SKILL.md.

### 5.2 Fallback skills

These skills duplicate superpowers: `brainstorming`, `writing-plans`, `executing-plans`, `test-driven-development`, `systematic-debugging`, `subagent-driven-development`, `finishing-a-development-branch` and `worktree-management`. Each becomes a concise skill (about 60–100 lines) with:
- a `## Fallback` section stating that the registry prefers an installed equivalent and that this is the stand-alone version;
- a short `## Method`, a `## Checklist` and a `## Verification and evidence`.

Other core template skills are full skills: `agent-authoring`, `skill-authoring`, `plugin-authoring`, `workflow-authoring`, `using-anvilos`, `minimal-complete-change` and `parallel-agent-work`.

### 5.3 Agent contracts

Every agent gets the sections the validator already defines for the 16 routed agents: Role, Responsibilities, Scope boundaries, Inputs, Outputs, Skills, Tools, Permissions, Dependencies, Quality expectations, Handoff, Completion criteria, Method, Required report. Reviewer and auditor agents get read-only tools; implementers get only what their method needs.

### 5.4 Enforcement

- **Validator:** the contract check runs for **all** agents, not only `ROUTED_AGENTS`.
- **New test** `anvilos-tests/skill-depth.test.mjs`:
  - no skill contains the template phrases;
  - every non-fallback skill has sections 1–9 in order;
  - every fallback skill has `## Fallback`, `## Method`, `## Checklist` and `## Verification and evidence`;
  - no non-core skill references `engine/cli.mjs`;
  - every `references/` link resolves;
  - a `PENDING` list of not-yet-rewritten skills may **only shrink**: batch 1 leaves the batch 2 and 3 skills, and batch 3 empties it.

### 5.5 Batch contents

- **Batch 1 (0.4.0):**
  - the 32 routed template skills (quality: security-engineering, testing-qa, accessibility-audit, regression-analysis, threat-modeling, dependency-supply-chain, release-quality-gates, code-review; engineering: design-system, application-audit, frontend, database, requirements, architecture, backend, api-contract, fullstack-wiring, form-and-workflow, data-contract; operations: release-management, deployment-release, observability, database-migrations, maintenance; integrations: integration-engineering, mcp-integration, external-service-integration; seo: seo; core fallbacks: brainstorming, writing-plans, systematic-debugging, test-driven-development);
  - **all 41 agent contracts**;
  - the validator rule and the depth test.
- **Batch 2 (0.4.1):** the remaining template skills in core, engineering, quality, operations and integrations.
- **Batch 3 (0.4.2):** the 21 remaining SEO skills.

### 5.6 Per-batch process

1. Write the skills and agents.
2. Run `npm run validate`, `npm test` and `npm run evals`.
3. Regenerate the catalog and CAPABILITY-AUDIT.
4. A fresh reviewer agent reviews the batch for accuracy, domain correctness and boundary rules. Critical or Important findings are fixed, with test-backed fixes where testable.
5. Docs upkeep: CHANGELOG, VALIDATION-REPORT, AGENT-REGISTRY (batch 1), and usage-guide §8 where descriptions change.
6. Version bump, then PR, CI green, merge.
7. Republish the guide page after confirming with the user.

## 6. Calls made by the designer (for the user to check)

1. **All 41 agent contracts land in batch 1**, not spread across the skill batches. This lets the validator enforce contracts for every agent from 0.4.0 on. Agents are formulaic, so this doesn't delay batch 1 much.
2. **Fallback list:** the eight skills in §5.2. The other seven core template skills become full skills.
3. **Size limits** of about 120–200 lines per SKILL.md (60–100 for fallbacks), with detail in `references/`.
4. The **`PENDING` allowlist** in the depth test lets batches merge while the rule stays strict for everything already rewritten.

## 7. Left to the builder

- The exact checklist items and decision rules per domain, grounded in current practice and each plugin's existing references.
- Which skills need a `references/` file (only where the content would push SKILL.md past the limit).
