# Workflow Catalog

> **0.2.0:** the orchestrator selects a **delivery path** from the classification. There are 13 paths (bug-fix, feature-change, feature-delivery, greenfield-product, refactor, ui-redesign, api-development, database-migration, security-review, performance, dependency-upgrade, release-preparation, maintenance), each with its own lifecycle phases 00–11 and gates scaled by size.
>
> **0.3.0:** in the 04-design phase, `claude-design-handoff` imports screens from a Claude Design canvas (`design import`). This adds the design gate and the `design-fidelity` quality gate, and `design diff` keeps the build in sync with canvas changes.
>
> The data lives in `plugins/anvilos-core/engine/data/delivery-paths.json` and is documented in the orchestrator skill's `references/lifecycle.md`. The playbooks below remain the human-readable phase contracts.

Workflows combine skills, agents, scripts, checkpoints, approvals, and verification. Dynamic modules live inside plugin `workflows/` directories. Every dynamic workflow has a portable playbook in `docs/workflows/`.

## Standard lifecycle

`discovery → requirements → audit → architecture/design → plan → implementation → integration → verification → release → handoff/operations`

The workflow may omit non-applicable phases for a small task, but it must record why. High-risk approvals remain mandatory.

## Workflow registry

| Workflow | Primary use | Key phases | Gate |
|---|---|---|---|
| Feature delivery | New feature or product capability | Clarify, architecture, plan, implement, verify, handoff | Approve material requirements/design/plan |
| Greenfield product | New application | Discovery, product requirements, architecture, UX, vertical slice, hardening | Approve product/architecture/design |
| Feature change | Existing application enhancement | Audit, impact analysis, plan, implement, regression | Approve material scope changes |
| Bug fix | Defect correction | Reproduce, isolate root cause, regression test, fix, verify | Escalate if root cause changes scope |
| Brownfield audit | Existing system assessment | Inventory, trace workflows, identify gaps, prioritize | Confirm audit scope/access |
| Full-stack module wiring | Connect an existing UI module end to end | Screen map, contracts, backend, frontend, workflow tests | Approve migrations/external effects |
| Security remediation | Address a verified security finding | Triage, threat assessment, patch, tests, retest | Approve production or destructive operations |
| SEO site audit | Analyze a website's organic/search readiness | Scope, crawl/data collection, specialist analysis, action plan | Confirm authorization and crawl scope |
| Release | Prepare controlled release | Diff, tests, risk, staging, go/no-go, deploy, smoke | Explicit production approval |
| Incident response | Handle service degradation | Triage, containment, recovery, monitoring, postmortem | Risky remediation approval |
| Integration | Connect a third-party system | Provider discovery, scopes, contracts, adapter, tests | Approve external writes/credentials |
| Challenge | Timed challenge with a deadline and a score to beat | Start the clock, approve scope, add the solution task, baseline, score loop with the honesty guard, secure, submit, report | Scope only; the `challenge-integrity` quality gate blocks on an unwaived guard block or a failed submission check. See [workflows/challenge.md](workflows/challenge.md) |
| Skill/plugin authoring | Extend Anvilos | Requirements, design, implementation, validation, packaging | Approve public release/source reuse |

## Parallelization rules

Parallelize independent read-only audits, research, and tests where practical. Agree shared contracts before parallel implementation. Use file ownership and worktrees for concurrent writers. Do not parallelize overlapping migrations, shared configuration changes, or edits to the same public API contract without a coordination plan.

## Quality gates

- Requirements: user goal and acceptance criteria are clear.
- Design/architecture: material choices are approved or recorded as assumptions.
- Implementation: code follows scope and project conventions.
- Verification: relevant tests and reviews have evidence.
- Release: required approvals, rollback, observability, and smoke checks are ready.
- Handoff: docs, unresolved work, and ownership are clear.

## Native workflow-to-playbook mapping

Each native dynamic workflow has a same-name Markdown playbook.

**How the native modules run (0.6.0).** Every step runs the real Anvilos specialist (`agentType: "<plugin>:<agent>"`, so its contract, tools, model and effort apply), gets the target and, when given, the active delivery's `status --brief` in its prompt, and returns a validated result (`status`, `summary`, `findings` with severity and evidence, `checksRun`, `blockers`, `residualRisks`). `brownfield-audit` and `fullstack-integration` map the target once with `codebase-scout` and pass the map to the reviewers instead of each re-reading the repository. `release-readiness`, `incident-triage` and `seo-site-audit` end with a synthesis step (`release-manager`, `incident-commander`, `seo-lead`) that receives every review. Arguments: `target`, `brief`, `agents` (run only these) and, where a workflow has conditional steps, `include`; skipped steps are logged and returned. The modules are generated: edit the spec in `scripts/build-workflows.mjs` and run `node scripts/build-workflows.mjs`, not the `.js` files.

 Use the Markdown playbook when dynamic workflows are unavailable or when a human-readable phase contract is preferred.

| Native workflow | Portable playbook |
|---|---|
| `feature-delivery` | `docs/workflows/feature-delivery.md` |
| `brownfield-audit` | `docs/workflows/brownfield-audit.md` |
| `security-review` | `docs/workflows/security-review.md` |
| `release-readiness` | `docs/workflows/release-readiness.md` |
| `workflow-health` | `docs/workflows/workflow-health.md` |
| `fullstack-integration` | `docs/workflows/fullstack-integration.md` |
| `architecture-review` | `docs/workflows/architecture-review.md` |
| `quality-gate` | `docs/workflows/quality-gate.md` |
| `privacy-security-gate` | `docs/workflows/privacy-security-gate.md` |
| `incident-triage` | `docs/workflows/incident-triage.md` |
| `seo-site-audit` | `docs/workflows/seo-site-audit.md` |
| `seo-page-review` | `docs/workflows/seo-page-review.md` |
| `integration-readiness` | `docs/workflows/integration-readiness.md` |

Dynamic modules coordinate bounded analysis and specialist delegation. They are not permission to perform production deployments, database migrations, destructive data operations, credential changes, or external writes. Those actions remain subject to the approval and environment controls documented in `docs/SECURITY-MODEL.md`.
