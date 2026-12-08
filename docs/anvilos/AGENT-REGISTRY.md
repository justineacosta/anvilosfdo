# Agent Registry

> **0.2.0:** the 16 agents routed by the Full Delivery Orchestrator have full contracts and least-privilege tools:
> - Core: `delivery-lead`, `workflow-planner`, `codebase-scout`, `plan-reviewer`, `workflow-state-auditor`, `context-curator`
> - Engineering: `product-analyst`, `system-architect`, `backend-engineer`, `frontend-engineer`, `fullstack-wiring-engineer`
> - Quality: `code-reviewer`, `security-reviewer`, `qa-architect`, `test-engineer`
>
> **0.3.0:** `anvilos-engineering:ux-design-reviewer` is the independent fidelity reviewer for Claude Design handoffs (gate `design-fidelity`), and is never the task owner. `frontend-engineer` builds the screens, and `design-system-engineer` builds the tokens and components.
> - Operations: `release-manager`
>
> **0.4.0:** all 57 agents have full contracts. The other 41 (domain packs, integrations, the remaining engineering, operations and quality agents, and the SEO agents) were rewritten from the v0.1.0 boilerplate, keeping their tool lists. Reviewers, auditors and the threat modeller are read-only, and tests check that every skill an agent lists exists.
>
> **0.4.2:** the 12 SEO agents were deepened to match the rewritten SEO skills. Each Method names the exact local scripts it runs, and all 12 have Bash and are instructed to use Bash only for those local, read-only scripts (no file edits; the frontmatter grants general Bash, bounded by the user's permission settings and the PreToolUse guard); script runs are reported in `checksRun` and recorded as evidence by the orchestrator.
>
> Each contract covers Role, Responsibilities, Scope boundaries, Inputs, Outputs, Skills, Tools, Permissions, Dependencies, Quality expectations, Handoff, Completion criteria, Method and Required report. Reviewers, analysts and planners are read-only; only implementers can edit. The validator enforces the contract sections, and `CAPABILITY-AUDIT.md` lists the completeness of every agent.

Agents are bounded workers. The model field is a preference, not a guarantee of availability or entitlement. Claude Code applies the tool allowlist declared in each agent file; a coordinator must still check the actual runtime capabilities.

## anvilos-core
- `delivery-lead` — cross-phase delivery coordination.
- `workflow-planner` — phase/dependency planning.
- `codebase-scout` — read-only project reconnaissance.
- `plan-reviewer` — plan completeness review.
- `context-curator` — project context maintenance.
- `workflow-state-auditor` — checkpoint/evidence reconciliation.

## anvilos-engineering
- `product-analyst` — user, value, requirements, acceptance criteria.
- `system-architect` — system structure and trade-offs.
- `database-architect` — data integrity and schema design.
- `api-architect` — API contracts.
- `frontend-engineer` — scoped UI implementation.
- `backend-engineer` — scoped service/domain implementation.
- `integration-engineer` — cross-service wiring.
- `ux-design-reviewer` — read-only UX review.
- `design-system-engineer` — tokens/primitives/components.
- `fullstack-wiring-engineer` — end-to-end workflow integration.

## anvilos-quality
- `security-reviewer`, `threat-modeler`, `qa-architect`, `test-engineer`, `code-reviewer`, `performance-engineer`, `accessibility-reviewer`, `supply-chain-auditor`, `privacy-reviewer`.

## anvilos-operations
- `release-manager`, `devops-engineer`, `sre-reviewer`, `incident-commander`, `documentation-specialist`, `migration-reviewer`.

## anvilos-seo
- `seo-lead`, `seo-technical`, `seo-content`, `seo-schema`, `seo-performance`, `seo-geo`, `seo-local`, `seo-ecommerce`, `seo-analytics`, `seo-competitor`, `seo-international`, `seo-content-strategist`.

## anvilos-integrations
- `mcp-architect`, `github-integration-engineer`, `vercel-integration-specialist`, `supabase-integration-specialist`, `browser-automation-specialist`, `provider-contract-reviewer`.

## anvilos-domain-packs
- `ecommerce-architect`, `crm-cms-specialist`, `ai-agent-architect`, `mobile-engineer`, `data-engineer`, `growth-engineer`, `game-systems-engineer`, `saas-tenant-architect`.

## Delegation checklist
1. Define a single outcome and non-overlapping file scope.
2. Provide context, approved decisions, relevant artifacts, and acceptance criteria.
3. Declare whether the task is analysis-only or may modify files.
4. Set dependencies and integration owner.
5. Require evidence and a structured completion report.
6. Review the output before treating it as complete.
