# Deepen Skills and Agents (Batch 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the template text in the 32 orchestrator-routed skills with real, checkable method, give all 41 incomplete agents full contracts, and enforce both with tests, shipping as 0.4.0.

**Architecture:**
- **Content changes** to `SKILL.md` and agent `.md` files, with `references/` added where needed.
- **Two enforcement mechanisms:**
  - a new `anvilos-tests/skill-depth.test.mjs`, with a `PENDING` list of not-yet-rewritten skills that can only shrink;
  - the validator's agent-contract check extended to every agent, with an `AGENTS_PENDING` list that this batch empties.

**Tech Stack:** Markdown skills and agents; Node ≥20 `node:test`; `scripts/validate-ecosystem.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-09-deepen-skills-agents-design.md` (approved 2026-12-09).

## Global Constraints

- **No new skills or agents.** Counts stay at 98 skills and 57 agents; COMPONENT-INVENTORY is unchanged.
- **Skill standard** (non-fallback), sections in order: `## Purpose`, `## When to use`, `## Method`, `## Decision rules`, `## Checklist`, `## Anti-patterns`, `## Verification and evidence`, `## Example`, `## Handoffs`. Length about 120–200 lines, with longer detail in `skills/<name>/references/*.md`.
- **Fallback standard:** `## Purpose`, `## Fallback`, `## Method`, `## Checklist`, `## Verification and evidence`, `## Handoffs`. Length about 60–100 lines.
- **Template phrases are banned in rewritten skills:** "Use this capability only when its outcome is relevant", "Inputs to establish", "Shared operating contract".
- **Plugin boundary:** no skill outside anvilos-core contains `engine/cli.mjs`. Evidence goes through `anvilos-core:delivery-orchestrator` (`evidence run --task <id> -- <command>`, `evidence record`).
- **Agent contract sections**, in order: Role, Responsibilities, Scope boundaries, Inputs, Outputs, Skills, Tools, Permissions, Dependencies, Quality expectations, Handoff, Completion criteria, Method, Required report.
  - Reviewers, auditors and architects that only advise get read-only tools (`Read, Grep, Glob`), plus `Bash` only when their method runs scanners or tests.
  - The Permissions section repeats the 5 standard bullets used by `code-reviewer.md`.
- **Accuracy over length.** No invented tool flags or standards; name real, widely used tools only as examples ("for example `npm audit`, `pip-audit`"), never as requirements.
- **Version 0.4.0** in all 7 `plugin.json` files, `marketplace.json`, `package.json`, `ANVILOS-PACKAGE-REFERENCE.json`, `anvilos-tests/docs.test.mjs`, the README badge and install line, the ANVILOS.md inventory heading, and the USAGE-GUIDE version.

## Review Focus

1. **A rewritten skill that still references a non-existent skill or agent** in `## Handoffs`: every qualified name must exist. Pinned in Task 1 (`handoffs name real capabilities`).
2. **A `references/` link that doesn't resolve.** Pinned in Task 1.
3. **A non-core skill calling the engine directly.** Pinned in Task 1 (boundary assertion).
4. **An agent listing a skill that doesn't exist** in its `## Skills` section. Pinned in Task 6 (`agent skills exist`).
5. **A reviewer agent granted write tools** (Write or Edit), which would break reviewer independence. Pinned in Task 6 (`reviewers are read-only`): agents whose name ends in `-reviewer`, `-auditor` or `threat-modeler` have no Write or Edit.

---

### Task 1: Enforcement scaffolding (depth test with PENDING, validator with AGENTS_PENDING)

**Files:**
- Create: `anvilos-tests/skill-depth.test.mjs`
- Modify: `scripts/validate-ecosystem.mjs` (`checkAgentContract`: all agents, `AGENTS_PENDING`; `CONTRACT_SECTIONS` gains `Method` and `Required report`)
- Test: `anvilos-tests/validator.test.mjs` (new assertions)

**Interfaces:**
- Produces:
  - `PENDING` (Set of `plugin:skill`) and `FALLBACKS` (Set: `anvilos-core:{brainstorming,writing-plans,executing-plans,test-driven-development,systematic-debugging,subagent-driven-development,finishing-a-development-branch,worktree-management}`) in `skill-depth.test.mjs`;
  - `AGENTS_PENDING` (Set of `plugin:agent`) in the validator.
- Later tasks remove names from these sets.

- [ ] **Step 1: Write the tests**
  - `skill-depth.test.mjs`:
    - `no template phrases outside PENDING`;
    - `non-fallback skills have the 9 sections in order`;
    - `fallback skills have the fallback sections`;
    - `no non-core skill references engine/cli.mjs`;
    - `references links resolve`;
    - `handoffs name real capabilities`: every backticked `anvilos-<plugin>:<name>` in a rewritten skill exists as a skill or agent;
    - `PENDING only shrinks`: every PENDING skill still contains a template phrase, so a rewritten skill must leave PENDING.

    Initial `PENDING` = all 80 template skills (from the batch lists in the spec).
  - `validator.test.mjs`: `validator requires the full contract for agents outside AGENTS_PENDING`. Assert from the script source that `checkAgentContract` no longer returns early for agents outside `ROUTED_AGENTS`, and that `AGENTS_PENDING` lists exactly the 41 incomplete agents; the existing `validator runs and passes` test then proves every non-pending agent has the full contract.
- [ ] **Step 2: Run them.** Expected: GREEN (everything is still pending), except the validator assertion, which is RED until the script changes.
- [ ] **Step 3: Change the validator.**
  - Check every agent not in `AGENTS_PENDING`.
  - Extend `CONTRACT_SECTIONS` with `Method` and `Required report`.
  - The 16 full agents already have them; verify with `npm run validate`.
- [ ] **Step 4: Run `npm test` and `npm run validate`.** Expected: all pass.
- [ ] **Step 5: Commit:** `test: skill-depth test and all-agent contract check with pending lists`

### Task 2: Quality skills (8)

**Files:**
- Rewrite: `plugins/anvilos-quality/skills/{security-engineering,testing-qa,accessibility-audit,regression-analysis,threat-modeling,dependency-supply-chain,release-quality-gates,code-review}/SKILL.md`
- Create: `references/` files only where content passes 200 lines

**Domain anchors** (the method each skill must encode):
- **security-engineering:** OWASP-style review of authentication, authorization, input handling, secrets and data exposure; secure defaults; findings with severity, recorded as `gate: security`.
- **testing-qa:** a risk-based test matrix (which layer for which risk); deterministic tests; recording runs with `evidence run`.
- **accessibility-audit:** WCAG 2.2 AA checks (semantics, keyboard, focus, contrast, motion, forms), manual and automated, recorded as `gate: accessibility`.
- **regression-analysis:** impact facts (`impact`), and which tests prove nothing else broke.
- **threat-modeling:** STRIDE per data flow, trust boundaries, abuse cases, then mitigations as risks (`risk add`).
- **dependency-supply-chain:** lockfiles, advisories, licences, pinning and provenance; tools as examples only.
- **release-quality-gates:** the eight Anvilos quality gates and readiness precedence; what blocks versus warns.
- **code-review:** correctness, then security, then data integrity, then maintainability; severity calibration; independence; the review JSON for `evidence record`.

- [ ] **Step 1:** Remove the 8 skills from `PENDING`, run `node --test anvilos-tests/skill-depth.test.mjs`, and confirm it fails on them.
- [ ] **Step 2:** Rewrite the 8 skills to the standard.
- [ ] **Step 3:** Run `node --test anvilos-tests/skill-depth.test.mjs`, `npm run validate` and `npm test`. Expected: PASS.
- [ ] **Step 4: Commit:** `feat(quality): deepen the 8 routed quality skills`

### Task 3: Engineering skills (11)

**Files:** `plugins/anvilos-engineering/skills/{requirements-engineering,architecture-planning,api-contract-design,database-engineering,backend-engineering,frontend-engineering,design-system-engineering,fullstack-wiring,form-and-workflow-engineering,data-contract-engineering,application-audit}/SKILL.md`

**Domain anchors:**
- **requirements-engineering:** testable acceptance criteria, `req add` shapes, scope boundaries.
- **architecture-planning:** ADRs, quality attributes, trade-off records.
- **api-contract-design:** resource and versioning rules, error model, idempotency, pagination, contract tests.
- **database-engineering:** modelling, constraints, indexes, transactions, migrations hand-off.
- **backend-engineering:** layering, validation at boundaries, error handling, observability.
- **frontend-engineering:** component boundaries, state, data loading, accessibility, performance budgets.
- **design-system-engineering:** semantic tokens, component APIs, variants, and the Claude Design `design tokens` route.
- **fullstack-wiring:** screen to API to persistence trace, no dead buttons or mocks, workflow tests.
- **form-and-workflow-engineering:** validation (client and server), error states, multi-step state, permissions.
- **data-contract-engineering:** schemas at boundaries, versioning, compatibility checks.
- **application-audit:** existing-app assessment (structure, risk hotspots, test gaps), feeding `project discover`.

- [ ] **Step 1:** Remove the 11 from `PENDING` and confirm the depth test fails on them.
- [ ] **Step 2:** Rewrite them.
- [ ] **Step 3:** Run the depth test, validate and `npm test`. Expected: PASS.
- [ ] **Step 4: Commit:** `feat(engineering): deepen the 11 routed engineering skills`

### Task 4: Operations (5), integrations (3) and SEO (1) skills

**Files:** `plugins/anvilos-operations/skills/{release-management,deployment-release,observability-operations,database-migrations,maintenance-operations}`, `plugins/anvilos-integrations/skills/{integration-engineering,mcp-integration,external-service-integration}`, `plugins/anvilos-seo/skills/seo`

**Domain anchors:**
- **Operations:** release notes and versioning; deploy plans with rollback, and `approve --op deploy --target`; logs, metrics, traces and alerts; expand/contract migrations with verified restore (Q09); dependency and maintenance cadence.
- **Integrations:** contracts with providers, retries and idempotency, webhook verification, secrets handling; MCP server scopes and least privilege; "discover before invoking".
- **SEO:** a routing hub to the 21 SEO specialist skills, with the audit method summary.

- [ ] **Steps 1–4:** Same pattern as Task 2. Commit: `feat(ops,integrations,seo): deepen the 9 routed skills`

### Task 5: Core fallbacks (4)

**Files:** `plugins/anvilos-core/skills/{brainstorming,writing-plans,systematic-debugging,test-driven-development}/SKILL.md`

- [ ] **Steps 1–4:** Same pattern, with the fallback standard. Each `## Fallback` says: "When an installed equivalent exists (for example superpowers' skill of the same name), the registry prefers it; this is the stand-alone method." Commit: `feat(core): concise methodology fallbacks for the routed core skills`

### Task 6: Full contracts for the 41 agents

**Files:**
- `plugins/anvilos-domain-packs/agents/*.md` (8)
- the 33 engineering, integrations, operations, quality and SEO agents listed in the audit
- `scripts/validate-ecosystem.mjs` (empty `AGENTS_PENDING`)
- Test: `anvilos-tests/agents.test.mjs`

- [ ] **Step 1: Add tests** to `agents.test.mjs`:
  - `agent skills exist`: each backticked skill in `## Skills` resolves in the registry;
  - `reviewers are read-only`: names ending in `-reviewer`, `-auditor` or `threat-modeler` have no Write or Edit in their tools.

  Then empty `AGENTS_PENDING`. Run `npm run validate` and confirm it fails with 41 agents missing sections.
- [ ] **Step 2:** Rewrite the 41 agents to the contract, modelled on `plugins/anvilos-quality/agents/code-reviewer.md`. Each gets:
  - a domain-specific Role, Responsibilities, Method (4–6 steps) and Quality expectations;
  - its plugin's skills;
  - least-privilege tools;
  - the standard Permissions bullets;
  - the Required report in agent-result JSON.
- [ ] **Step 3:** Run `npm run validate` and `npm test`. Expected: PASS.
- [ ] **Step 4: Commit:** `feat(agents): full contracts and least-privilege tools for all 57 agents`

### Task 7: Docs and 0.4.0

**Files:**
- the version fields listed in Global Constraints;
- `docs/anvilos/CHANGELOG.md` (0.4.0);
- `docs/anvilos/VALIDATION-REPORT.md` (0.4.0 section, plus CI required checks now enforced by GitHub branch protection);
- `docs/anvilos/CONTRIBUTING.md` (required checks enforced by GitHub);
- `docs/anvilos/AGENT-REGISTRY.md` (all 57 agents have contracts);
- `docs/anvilos/CAPABILITY-AUDIT.md` and the USAGE-GUIDE catalog (regenerated);
- USAGE-GUIDE §8 rows where skill descriptions changed materially.

- [ ] **Step 1:** Bump the versions and update the docs.
- [ ] **Step 2:** Run `npm run docs:catalog` and `registry audit --out docs/anvilos/CAPABILITY-AUDIT.md`.
- [ ] **Step 3:** Run `npm run validate`, `npm test`, `npm run evals` and `node scripts/build-usage-catalog.mjs --check`. Expected: PASS.
- [ ] **Step 4: Commit:** `docs: 0.4.0 deepened skills and agent contracts`

### Task 8: Review and ship

- [ ] **Step 1:** Dispatch a fresh reviewer agent (most capable model) on the batch diff. It checks accuracy and domain correctness of every rewritten skill and agent, boundary rules and the Review Focus items.
- [ ] **Step 2:** Fix Critical and Important findings, with test-backed fixes where testable, and re-run the suite.
- [ ] **Step 3:** Push and open PR #10. All 3 required CI checks must pass; branch protection enforces it. Merge with a merge commit, sync main, delete the branch.
- [ ] **Step 4:** Ask the user before republishing the guide web page.
