# Deepen Skills, Batch 2 (0.4.1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite the 37 remaining non-SEO template skills to the skill standard, harden the depth and agent tests, complete the engine command forms in the batch-1 skills, and release 0.4.1.

**Architecture:** Content work, gated by the batch-1 tests. Each content task removes its skills from `PENDING` in `anvilos-tests/skill-depth.test.mjs` (RED), rewrites them (GREEN), regenerates the catalog and audit, and commits. Task 1 hardens the tests first, so every later task runs under the stricter rules.

**Tech Stack:** Markdown skills; Node `node:test`; the Anvilos validator and engine registry.

**Spec:** `docs/superpowers/specs/2026-12-09-deepen-skills-agents-design.md` (approved). Batch-1 plan and rulings: `docs/superpowers/plans/2026-12-09-deepen-skills-batch1.md`.

## Global Constraints

- **Skill standard (non-fallback), in order:** `## Purpose`, `## When to use`, `## Method`, `## Decision rules`, `## Checklist`, `## Anti-patterns`, `## Verification and evidence`, `## Example`, `## Handoffs`.
- **Fallback standard:** `## Purpose`, `## Fallback`, `## Method`, `## Checklist`, `## Verification and evidence`, `## Handoffs`. The `## Fallback` text is: "When an installed equivalent exists (for example superpowers' skill of the same name), the registry prefers it and this skill should not be used. This is the stand-alone method for environments without it."
- **Banned template phrases:** "Use this capability only when its outcome is relevant", "Inputs to establish", "Shared operating contract".
- **Plugin boundary:** non-core skills never contain `engine/cli.mjs`, `ENGINE ` or `` `anvilos <engine-group> ``; they reach the engine "via `anvilos-core:delivery-orchestrator`". Core skills write `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs"`.
- **Engine commands are written in full:** `approve --op <class> --target <env> --statement "<user's words>"`, `cr approve <CR-id> --statement "…"`, `contract answer <q> --status <draft|answered|n/a>`. `risk add` takes probability and impact as integers 1–5.
- **Handoffs** name only existing capabilities as `` `anvilos-<plugin>:<name>` ``.
- **Length:** about 60–100 dense lines per skill (batch-1 ruling); extra depth goes in `references/` only where it earns its place.
- **Safety:** production, destructive, migration, credential, publishing, external-write and financial actions always need explicit approval; the PreToolUse guard is never presented as complete.
- **Version:** 0.4.1 in every version field listed in the batch-1 plan's Task 7.
- Regenerate per content task: `npm run docs:catalog` and `node plugins/anvilos-core/engine/cli.mjs registry audit --out docs/anvilos/CAPABILITY-AUDIT.md`.

## Review Focus

1. **A rewritten domain-pack skill that gives specialised advice wrongly** (payments, multi-tenancy, AI agents, mobile): a model would act on it. The reviewer checks domain accuracy deliberately.
2. **A core authoring skill (skill-, agent-, plugin-, workflow-authoring) that contradicts the repo's own validator rules:** a model following it would write components that fail `npm run validate`. Task 5 adds a test that each authoring skill names the sections or fields the validator requires.
3. **A fallback that drifts from the method the orchestrator expects** (executing-plans, subagent-driven-development): pinned by the fallback section test and the reviewer.
4. **An integration skill that encourages live external writes or credential handling:** pinned by the safety constraint and the reviewer.
5. **`PENDING` growing again:** pinned in Task 1 (size cap).

---

### Task 1: Test hardening and full engine command forms

**Files:**
- Modify: `anvilos-tests/skill-depth.test.mjs`, `anvilos-tests/agents.test.mjs`, `plugins/anvilos-core/engine/lib/registry.mjs`, `scripts/validate-ecosystem.mjs`
- Modify (command forms): `plugins/anvilos-operations/skills/{database-migrations,deployment-release,release-management}/SKILL.md`, `plugins/anvilos-quality/skills/release-quality-gates/SKILL.md`, `plugins/anvilos-engineering/skills/requirements-engineering/SKILL.md`

**Interfaces:**
- Produces: `PENDING_CAP` (number, 58 at start) exported from `skill-depth.test.mjs`; each content task lowers it by the number of skills it rewrites. `AGENT_CONTRACT_SECTIONS` in `registry.mjs` becomes the 14 sections the validator uses, and the validator imports it instead of keeping its own copy.

- [ ] **Step 1: Write the tests.**
  - `PENDING never exceeds PENDING_CAP` (`PENDING.size <= PENDING_CAP`).
  - The boundary test also rejects `ENGINE ` and `` `anvilos (task|evidence|approve|req|cr|risk|artifact|quality|contract|report|impact|design|project) `` in non-core skills.
  - `engine commands are written in full`: in every rewritten skill, each `` `approve --op `` span contains `--statement`, each `` `cr approve `` is followed by a `CR-` id placeholder, and each `` `contract answer `` contains `--status`.
  - `reviewers are read-only` selects agents whose `## Tools` text says "read-only" or whose role says "read-only reviewer|auditor|threat modeller", and asserts no Write or Edit. Bash must appear in the text as limited to read-only checks.
  - `AGENT_CONTRACT_SECTIONS.length === 14`, and the validator uses the registry's list.
- [ ] **Step 2: Run.** Expected: FAIL on the command-form test (6 places) and the 14-section assertion. For the guards that already pass (cap, wrapper form, reviewer selection), plant a violation in a scratch copy of one skill or agent, confirm the test catches it, then remove the plant.
- [ ] **Step 3: Implement.** Write the full forms; move the section list to the registry (the audit column becomes `missing N/14`); delete the validator's copy and the empty `AGENTS_PENDING`.
- [ ] **Step 4: Run** `npm test` and `npm run validate`, regenerate the audit. Expected: PASS.
- [ ] **Step 5: Commit:** `test: harden skill-depth and agent tests; full engine command forms`

### Task 2: Quality skills (4)

`performance-engineering`, `privacy-data-governance`, `reliability-review`, `test-automation-engineering`.

- [ ] **Step 1:** Unpend the 4 and lower `PENDING_CAP` by 4. Run the depth test. Expected: FAIL (template phrases and sections).
- [ ] **Step 2:** Rewrite to the standard, with domain specifics: measurement before optimisation and budgets (performance); data inventory, lawful basis, retention and deletion, no legal advice (privacy); SLOs, error budgets, failure modes and degradation (reliability); test pyramid, flake policy, fixtures and CI wiring (test automation).
- [ ] **Step 3:** Regenerate the catalog and audit; run `npm test` and `npm run validate`. Expected: PASS.
- [ ] **Step 4: Commit:** `feat(quality): deepen the remaining 4 quality skills`

### Task 3: Operations (3) and engineering (2) skills

`cloud-devops`, `environment-configuration`, `incident-response`; `documentation-handoff`, `product-discovery`. Same steps as Task 2 (cap −5). Content anchors: plan/dry-run before apply, least privilege, rollback (cloud-devops); config per environment, secrets by reference, validation at start-up (environment-configuration); severity, timeline, containment, blameless postmortem, production actions only with approval (incident-response); audience-first docs, verified examples, docs report (documentation-handoff); problem, users, outcomes, assumptions to test, non-goals (product-discovery).
Commit: `feat(ops,engineering): deepen 5 operations and engineering skills`

### Task 4: Integrations skills (7)

`browser-automation`, `github-integration`, `integration-testing`, `supabase-integration`, `tool-discovery`, `vercel-integration`, `webhook-engineering`. Same steps (cap −7). Anchors: local or approved test targets only, no third-party logins or CAPTCHAs (browser); least-privilege workflow permissions, SHA-pinned actions, no secrets to fork PRs, no settings changes (GitHub); fixtures, sandbox, contract tests (integration testing); row-level security on every exposed table, service-role key server-side only (Supabase); discover before assuming, never install without approval (tool discovery); env scoping, preview vs production separation, no deploys without approval (Vercel); signature verification, replay window, idempotency, retries, dead-letter (webhooks).
Commit: `feat(integrations): deepen the remaining 7 integration skills`

### Task 5: Core skills (7 standard + 4 fallbacks)

Standard: `agent-authoring`, `minimal-complete-change`, `parallel-agent-work`, `plugin-authoring`, `skill-authoring`, `using-anvilos`, `workflow-authoring`. Fallbacks: `executing-plans`, `subagent-driven-development`, `finishing-a-development-branch`, `worktree-management`.

- [ ] **Step 1:** Add the test `authoring skills match the validator`: `agent-authoring` names all 14 `AGENT_CONTRACT_SECTIONS`; `skill-authoring` names the 9 standard sections and the frontmatter fields `name` and `description`; `plugin-authoring` names `.claude-plugin/plugin.json` and `claude plugin validate`; `workflow-authoring` names `export const meta`. Unpend the 11 and lower the cap by 11. Run. Expected: FAIL.
- [ ] **Step 2:** Rewrite. Core skills use `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs"` for any engine command. Fallbacks keep to the fallback standard and name the engine's task and evidence commands where they apply.
- [ ] **Step 3:** Regenerate; run `npm test` and `npm run validate`. Expected: PASS.
- [ ] **Step 4: Commit:** `feat(core): deepen the remaining core skills and fallbacks`

### Task 6: Domain-pack skills (10)

`ai-agent-engineering`, `ai-automation-engineering`, `crm-cms-engineering`, `data-engineering-analytics`, `ecommerce-engineering`, `game-development`, `growth-marketing-engineering`, `mobile-engineering`, `multi-tenant-saas-engineering`, `product-management`. Same steps as Task 2 (cap −10, ending at 21: the SEO skills). Content stays consistent with the matching domain-pack agent contracts written in 0.4.0. Game development covers original designs only.
Commit: `feat(domain-packs): deepen the 10 domain-pack skills`

### Task 7: Docs and 0.4.1

- [ ] **Step 1:** Bump every version field to 0.4.1 (same list as batch 1, including `anvilos-tests/docs.test.mjs`).
- [ ] **Step 2:** Update CHANGELOG (0.4.1), VALIDATION-REPORT (0.4.1 section), the CAPABILITY-AUDIT assessment line, and USAGE-GUIDE §8 rows where a skill's purpose changed materially. Check the rest of the DOCS-MAINTENANCE matrix.
- [ ] **Step 3:** Regenerate the catalog, audit and page; run `npm run validate`, `npm test`, `npm run evals`, `node scripts/build-usage-catalog.mjs --check` and `claude plugin validate` on all 7 plugins. Expected: PASS.
- [ ] **Step 4: Commit:** `docs: 0.4.1 deepened skills (batch 2)`

### Task 8: Review, PR and merge

- [ ] **Step 1:** Dispatch a fresh reviewer (Opus) on the whole branch with this plan's Review Focus.
- [ ] **Step 2:** Re-grade findings by effect; fix Critical and Important ones test-first in one pass; ledger the minors.
- [ ] **Step 3:** Open the PR (required CI checks), wait for green, merge with a merge commit, verify on `main`.
- [ ] **Step 4:** Ask before republishing the usage-guide page.
