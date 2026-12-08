# Anvilos capability audit (spec §1.2)

The classification below is hand-written from inspecting the actual implementations (baseline v0.1.0 audit on 2026-12-03, updated for 0.2.0). The inventory tables after it are **generated** from the capability registry with:

```bash
node plugins/anvilos-core/engine/cli.mjs registry audit --out docs/anvilos/CAPABILITY-AUDIT.md
```

The generated block is replaced on each run and the text above it is preserved. A test (`anvilos-tests/docs.test.mjs`) fails if it drifts from the code.

## Classification

| Classification | Components (0.2.0 status) |
|---|---|
| **Existing and reusable** | Marketplace and plugin packaging; structural validator (extended); install dry run; debt ledger; project inventory (now shares the engine's marker table); legacy-state migration; security model; output contracts (the agent-result contract is now used by `task submit`); templates; SEO plugin and scripts; the specialist skills as procedural knowledge |
| **Improved in 0.2.0** | `delivery-orchestrator` (rewritten around the engine and the 10-question contract); `anvilos` router (registry-based); `workflow-resume` (reconcile-first); `anvilos-status`; `plan-canvas` (delivery board + design-gate registration); 16 routed agents (full contracts, least privilege); commands `delivery`, `plan`, `audit`, `status`, `resume`, `review`, `test`, `security`, `release`; SessionStart hook |
| **New in 0.2.0** | Delivery engine (26 library modules, 18 CLI handlers); delivery schema v2; config schema; Delivery Intelligence Contract tracking; capability registry and routing data; task graph with ownership and isolation; requirements traceability, baselines and change requests; approval gates with staleness; evidence registry with redaction; quality gates and release readiness; risk register; budgets; recovery reconciliation; change-impact facts; contract reports; delivery board; PreToolUse guard; `change-impact-analysis` and `delivery-retrospective` skills; `impact` and `improve` commands; 14 orchestration eval scenarios |
| **Partially implemented** | Native workflow modules: still analysis fan-outs, used only as optional accelerators. Skill-activation evals: cases with no automated runner. Live model-behaviour evals: scripts written, NOT RUN |
| **Needs improvement** | The 41 agents not routed by the orchestrator still use the v0.1.0 boilerplate body (marked `missing 12/12` below); many specialist skills share a templated skeleton |
| **Redundant (kept by decision)** | The `anvilos-core` skills `brainstorming`, `test-driven-development`, `systematic-debugging`, `writing-plans`, `executing-plans`, `subagent-driven-development`, `worktree-management` and `finishing-a-development-branch` overlap with superpowers. They are kept so Anvilos stands alone, and the registry prefers installed equivalents. Also redundant: the playbook pairs `incident-response`/`incident-triage`, `release`/`release-readiness` and `seo-audit`/`seo-site-audit` |
| **Fixed conflicts** | Plugin commands called the repo-root CLI, which isn't installed with plugins (now the plugin-local engine); the missing `anvilos-config.schema.json` (added); the reference test path `tests/` (now `anvilos-tests/`); the duplicate LICENSE (removed; the repo-root MIT license is authoritative) |
| **Deprecated** | ForgeOS names (migration script retained) |
| **Unsupported / unverified** | Native workflows need the Workflow tool and user opt-in. P3–P5 capabilities are documentation and roadmap only |

<!-- anvilos:generated:start -->
## Inventory summary

| Kind | Count |
|---|---|
| Agents | 57 |
| Skills | 98 |
| Commands | 21 |
| Native workflows | 13 |
| Playbooks | 23 |
| Hooks | 3 |
| Scripts | 11 |
| Templates | 9 |

## Agents

| Agent | Tools | Model | Contract | Location |
|---|---|---|---|---|
| anvilos-core:codebase-scout | Read, Grep, Glob | haiku | complete | plugins/anvilos-core/agents/codebase-scout.md |
| anvilos-core:context-curator | Read, Grep, Glob | sonnet | complete | plugins/anvilos-core/agents/context-curator.md |
| anvilos-core:delivery-lead | Read, Grep, Glob | sonnet | complete | plugins/anvilos-core/agents/delivery-lead.md |
| anvilos-core:plan-reviewer | Read, Grep, Glob | sonnet | complete | plugins/anvilos-core/agents/plan-reviewer.md |
| anvilos-core:workflow-planner | Read, Grep, Glob | sonnet | complete | plugins/anvilos-core/agents/workflow-planner.md |
| anvilos-core:workflow-state-auditor | Read, Grep, Glob, Bash | sonnet | complete | plugins/anvilos-core/agents/workflow-state-auditor.md |
| anvilos-domain-packs:ai-agent-architect | Read, Grep, Glob | opus | missing 12/12 | plugins/anvilos-domain-packs/agents/ai-agent-architect.md |
| anvilos-domain-packs:crm-cms-specialist | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-domain-packs/agents/crm-cms-specialist.md |
| anvilos-domain-packs:data-engineer | Read, Grep, Glob, Write, Edit, Bash | sonnet | missing 12/12 | plugins/anvilos-domain-packs/agents/data-engineer.md |
| anvilos-domain-packs:ecommerce-architect | Read, Grep, Glob | opus | missing 12/12 | plugins/anvilos-domain-packs/agents/ecommerce-architect.md |
| anvilos-domain-packs:game-systems-engineer | Read, Grep, Glob, Write, Edit, Bash | sonnet | missing 12/12 | plugins/anvilos-domain-packs/agents/game-systems-engineer.md |
| anvilos-domain-packs:growth-engineer | Read, Grep, Glob, Write, Edit, Bash | sonnet | missing 12/12 | plugins/anvilos-domain-packs/agents/growth-engineer.md |
| anvilos-domain-packs:mobile-engineer | Read, Grep, Glob, Write, Edit, Bash | sonnet | missing 12/12 | plugins/anvilos-domain-packs/agents/mobile-engineer.md |
| anvilos-domain-packs:saas-tenant-architect | Read, Grep, Glob | opus | missing 12/12 | plugins/anvilos-domain-packs/agents/saas-tenant-architect.md |
| anvilos-engineering:api-architect | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-engineering/agents/api-architect.md |
| anvilos-engineering:backend-engineer | Read, Grep, Glob, Edit, Write, Bash | sonnet | complete | plugins/anvilos-engineering/agents/backend-engineer.md |
| anvilos-engineering:database-architect | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-engineering/agents/database-architect.md |
| anvilos-engineering:design-system-engineer | Read, Grep, Glob, Write, Edit, Bash | sonnet | missing 12/12 | plugins/anvilos-engineering/agents/design-system-engineer.md |
| anvilos-engineering:frontend-engineer | Read, Grep, Glob, Edit, Write, Bash | sonnet | complete | plugins/anvilos-engineering/agents/frontend-engineer.md |
| anvilos-engineering:fullstack-wiring-engineer | Read, Grep, Glob, Edit, Write, Bash | sonnet | complete | plugins/anvilos-engineering/agents/fullstack-wiring-engineer.md |
| anvilos-engineering:integration-engineer | Read, Grep, Glob, Write, Edit, Bash | sonnet | missing 12/12 | plugins/anvilos-engineering/agents/integration-engineer.md |
| anvilos-engineering:product-analyst | Read, Grep, Glob | sonnet | complete | plugins/anvilos-engineering/agents/product-analyst.md |
| anvilos-engineering:system-architect | Read, Grep, Glob | opus | complete | plugins/anvilos-engineering/agents/system-architect.md |
| anvilos-engineering:ux-design-reviewer | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-engineering/agents/ux-design-reviewer.md |
| anvilos-integrations:browser-automation-specialist | Read, Grep, Glob, Write, Edit, Bash | sonnet | missing 12/12 | plugins/anvilos-integrations/agents/browser-automation-specialist.md |
| anvilos-integrations:github-integration-engineer | Read, Grep, Glob, Write, Edit, Bash | sonnet | missing 12/12 | plugins/anvilos-integrations/agents/github-integration-engineer.md |
| anvilos-integrations:mcp-architect | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-integrations/agents/mcp-architect.md |
| anvilos-integrations:provider-contract-reviewer | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-integrations/agents/provider-contract-reviewer.md |
| anvilos-integrations:supabase-integration-specialist | Read, Grep, Glob, Bash | sonnet | missing 12/12 | plugins/anvilos-integrations/agents/supabase-integration-specialist.md |
| anvilos-integrations:vercel-integration-specialist | Read, Grep, Glob, Bash | sonnet | missing 12/12 | plugins/anvilos-integrations/agents/vercel-integration-specialist.md |
| anvilos-operations:devops-engineer | Read, Grep, Glob, Write, Edit, Bash | sonnet | missing 12/12 | plugins/anvilos-operations/agents/devops-engineer.md |
| anvilos-operations:documentation-specialist | Read, Grep, Glob, Write, Edit | sonnet | missing 12/12 | plugins/anvilos-operations/agents/documentation-specialist.md |
| anvilos-operations:incident-commander | Read, Grep, Glob, Bash | sonnet | missing 12/12 | plugins/anvilos-operations/agents/incident-commander.md |
| anvilos-operations:migration-reviewer | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-operations/agents/migration-reviewer.md |
| anvilos-operations:release-manager | Read, Grep, Glob, Bash | sonnet | complete | plugins/anvilos-operations/agents/release-manager.md |
| anvilos-operations:sre-reviewer | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-operations/agents/sre-reviewer.md |
| anvilos-quality:accessibility-reviewer | Read, Grep, Glob, Bash | sonnet | missing 12/12 | plugins/anvilos-quality/agents/accessibility-reviewer.md |
| anvilos-quality:code-reviewer | Read, Grep, Glob | sonnet | complete | plugins/anvilos-quality/agents/code-reviewer.md |
| anvilos-quality:performance-engineer | Read, Grep, Glob, Bash | sonnet | missing 12/12 | plugins/anvilos-quality/agents/performance-engineer.md |
| anvilos-quality:privacy-reviewer | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-quality/agents/privacy-reviewer.md |
| anvilos-quality:qa-architect | Read, Grep, Glob, Bash | sonnet | complete | plugins/anvilos-quality/agents/qa-architect.md |
| anvilos-quality:security-reviewer | Read, Grep, Glob | opus | complete | plugins/anvilos-quality/agents/security-reviewer.md |
| anvilos-quality:supply-chain-auditor | Read, Grep, Glob, Bash | sonnet | missing 12/12 | plugins/anvilos-quality/agents/supply-chain-auditor.md |
| anvilos-quality:test-engineer | Read, Grep, Glob, Edit, Write, Bash | sonnet | complete | plugins/anvilos-quality/agents/test-engineer.md |
| anvilos-quality:threat-modeler | Read, Grep, Glob | opus | missing 12/12 | plugins/anvilos-quality/agents/threat-modeler.md |
| anvilos-seo:seo-analytics | Read, Grep, Glob, Bash | sonnet | missing 12/12 | plugins/anvilos-seo/agents/seo-analytics.md |
| anvilos-seo:seo-competitor | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-seo/agents/seo-competitor.md |
| anvilos-seo:seo-content | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-seo/agents/seo-content.md |
| anvilos-seo:seo-content-strategist | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-seo/agents/seo-content-strategist.md |
| anvilos-seo:seo-ecommerce | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-seo/agents/seo-ecommerce.md |
| anvilos-seo:seo-geo | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-seo/agents/seo-geo.md |
| anvilos-seo:seo-international | Read, Grep, Glob, Bash | sonnet | missing 12/12 | plugins/anvilos-seo/agents/seo-international.md |
| anvilos-seo:seo-lead | Read, Grep, Glob, Bash | sonnet | missing 12/12 | plugins/anvilos-seo/agents/seo-lead.md |
| anvilos-seo:seo-local | Read, Grep, Glob | sonnet | missing 12/12 | plugins/anvilos-seo/agents/seo-local.md |
| anvilos-seo:seo-performance | Read, Grep, Glob, Bash | sonnet | missing 12/12 | plugins/anvilos-seo/agents/seo-performance.md |
| anvilos-seo:seo-schema | Read, Grep, Glob, Bash | sonnet | missing 12/12 | plugins/anvilos-seo/agents/seo-schema.md |
| anvilos-seo:seo-technical | Read, Grep, Glob, Bash | sonnet | missing 12/12 | plugins/anvilos-seo/agents/seo-technical.md |

## Skills

| Name | Description | Location |
|---|---|---|
| anvilos-core:agent-authoring | Defines specialist agents with bounded scope, tool permissions, and output contracts. Use when creating or rev | plugins/anvilos-core/skills/agent-authoring/SKILL.md |
| anvilos-core:anvilos | Primary Anvilos entry point and skill router. Use whenever the user says "use anvilos", "with anvilos", "run a | plugins/anvilos-core/skills/anvilos/SKILL.md |
| anvilos-core:anvilos-status | Shows the state of Anvilos deliveries (phase, gates, contract gaps, tasks, readiness, risks, budget, next acti | plugins/anvilos-core/skills/anvilos-status/SKILL.md |
| anvilos-core:brainstorming | Clarifies intent and resolves decisions before creative or materially ambiguous work begins. Use before new fe | plugins/anvilos-core/skills/brainstorming/SKILL.md |
| anvilos-core:change-impact-analysis | Answers "What will be affected?" (Q03) for a proposed change: affected files, modules, APIs, data, permissions | plugins/anvilos-core/skills/change-impact-analysis/SKILL.md |
| anvilos-core:delivery-orchestrator | Anvilos Full Delivery Orchestrator. Coordinates software delivery from intent to production readiness through | plugins/anvilos-core/skills/delivery-orchestrator/SKILL.md |
| anvilos-core:delivery-retrospective | Answers "How can the next delivery be better?" (Q10): analyses a delivery's recorded history, retries, failed | plugins/anvilos-core/skills/delivery-retrospective/SKILL.md |
| anvilos-core:executing-plans | Executes approved plans in bounded, verifiable increments. Use to carry out an approved implementation plan. | plugins/anvilos-core/skills/executing-plans/SKILL.md |
| anvilos-core:finishing-a-development-branch | Verifies, summarizes, and prepares completed work for integration or handoff. Use when implementation is compl | plugins/anvilos-core/skills/finishing-a-development-branch/SKILL.md |
| anvilos-core:minimal-complete-change | Chooses the smallest complete, maintainable change and records justified shortcuts explicitly. Use throughout | plugins/anvilos-core/skills/minimal-complete-change/SKILL.md |
| anvilos-core:parallel-agent-work | Coordinates concurrent agents safely using dependency graphs and file ownership. Use when multiple independent | plugins/anvilos-core/skills/parallel-agent-work/SKILL.md |
| anvilos-core:plugin-authoring | Builds valid, modular Claude Code plugins and marketplace entries. Use when creating or revising a plugin or m | plugins/anvilos-core/skills/plugin-authoring/SKILL.md |
| anvilos-core:skill-authoring | Creates, tests, documents, and maintains reliable Claude Code skills. Use when creating or revising a skill. | plugins/anvilos-core/skills/skill-authoring/SKILL.md |
| anvilos-core:subagent-driven-development | Delegates independent, well-scoped implementation tasks with explicit review and integration. Use for larger p | plugins/anvilos-core/skills/subagent-driven-development/SKILL.md |
| anvilos-core:systematic-debugging | Finds root causes through evidence-driven hypothesis testing. Use for bugs, failing tests, unexpected behavior | plugins/anvilos-core/skills/systematic-debugging/SKILL.md |
| anvilos-core:test-driven-development | Applies a practical Red-Green-Refactor cycle for behavior changes. Use for features, bug fixes, refactors, and | plugins/anvilos-core/skills/test-driven-development/SKILL.md |
| anvilos-core:using-anvilos | Explains how Anvilos components are discovered, selected, combined, and handed off. Use at session start when | plugins/anvilos-core/skills/using-anvilos/SKILL.md |
| anvilos-core:workflow-authoring | Designs resumable playbooks and native dynamic workflow modules with safe fallbacks. Use when creating or modi | plugins/anvilos-core/skills/workflow-authoring/SKILL.md |
| anvilos-core:workflow-resume | Resumes an Anvilos delivery after an interruption by reconciling the engine's recorded state with the actual r | plugins/anvilos-core/skills/workflow-resume/SKILL.md |
| anvilos-core:worktree-management | Creates and manages isolated Git worktrees for parallel or risky development. Use when isolation materially re | plugins/anvilos-core/skills/worktree-management/SKILL.md |
| anvilos-core:writing-plans | Creates small, testable, dependency-aware implementation plans. Use after requirements and design are sufficie | plugins/anvilos-core/skills/writing-plans/SKILL.md |
| anvilos-domain-packs:ai-agent-engineering | Designs tool-using agents with bounded autonomy, state, permissions, evaluations, and human oversight. Use whe | plugins/anvilos-domain-packs/skills/ai-agent-engineering/SKILL.md |
| anvilos-domain-packs:ai-automation-engineering | Builds reliable AI-powered workflow automation with triggers, approvals, retries, observability, and fallbacks | plugins/anvilos-domain-packs/skills/ai-automation-engineering/SKILL.md |
| anvilos-domain-packs:crm-cms-engineering | Builds CRM and CMS modules including customer records, pipelines, content lifecycle, permissions, and auditabi | plugins/anvilos-domain-packs/skills/crm-cms-engineering/SKILL.md |
| anvilos-domain-packs:data-engineering-analytics | Designs ingestion, transformation, analytics models, data quality checks, and reporting pipelines. Use for ana | plugins/anvilos-domain-packs/skills/data-engineering-analytics/SKILL.md |
| anvilos-domain-packs:ecommerce-engineering | Designs and implements e-commerce catalog, cart, checkout, orders, payments, fulfillment, and seller workflows | plugins/anvilos-domain-packs/skills/ecommerce-engineering/SKILL.md |
| anvilos-domain-packs:game-development | Plans and implements game systems, gameplay loops, input, state, assets, performance, and build pipelines. Use | plugins/anvilos-domain-packs/skills/game-development/SKILL.md |
| anvilos-domain-packs:growth-marketing-engineering | Builds measurable acquisition, conversion, lifecycle, attribution, and experimentation systems. Use for market | plugins/anvilos-domain-packs/skills/growth-marketing-engineering/SKILL.md |
| anvilos-domain-packs:mobile-engineering | Implements mobile application architecture, navigation, state, offline behavior, notifications, and platform i | plugins/anvilos-domain-packs/skills/mobile-engineering/SKILL.md |
| anvilos-domain-packs:multi-tenant-saas-engineering | Designs tenant isolation, organization management, subscriptions, entitlements, and SaaS administration. Use f | plugins/anvilos-domain-packs/skills/multi-tenant-saas-engineering/SKILL.md |
| anvilos-domain-packs:product-management | Connects strategy, roadmap, prioritization, user feedback, outcomes, and delivery decisions. Use for product p | plugins/anvilos-domain-packs/skills/product-management/SKILL.md |
| anvilos-engineering:api-contract-design | Designs API contracts before implementation: resources and operations, request and response shapes, error mode | plugins/anvilos-engineering/skills/api-contract-design/SKILL.md |
| anvilos-engineering:application-audit | Assesses an existing application before changing it: structure and stack, how it builds, tests and deploys, ri | plugins/anvilos-engineering/skills/application-audit/SKILL.md |
| anvilos-engineering:architecture-planning | Designs the structure of a system or major feature: components and boundaries, data and integration flows, qua | plugins/anvilos-engineering/skills/architecture-planning/SKILL.md |
| anvilos-engineering:backend-engineering | Implements server-side behaviour: request handling, business logic, persistence, background jobs and integrati | plugins/anvilos-engineering/skills/backend-engineering/SKILL.md |
| anvilos-engineering:claude-design-handoff | Hands off a Claude Design canvas (a claude.ai/artifact link to a design canvas with screens and a design syste | plugins/anvilos-engineering/skills/claude-design-handoff/SKILL.md |
| anvilos-engineering:data-contract-engineering | Maintains typed, validated contracts for data crossing boundaries (API payloads, events, files, shared types b | plugins/anvilos-engineering/skills/data-contract-engineering/SKILL.md |
| anvilos-engineering:database-engineering | Designs and changes data models and queries: entities, keys and constraints, indexes, transactions and isolati | plugins/anvilos-engineering/skills/database-engineering/SKILL.md |
| anvilos-engineering:design-system-engineering | Builds and governs the design system: semantic design tokens, theming (including dark mode), reusable componen | plugins/anvilos-engineering/skills/design-system-engineering/SKILL.md |
| anvilos-engineering:documentation-handoff | Produces useful architecture, operations, API, user, and delivery documentation. Use for substantial work requ | plugins/anvilos-engineering/skills/documentation-handoff/SKILL.md |
| anvilos-engineering:form-and-workflow-engineering | Builds forms and multi-step workflows: field validation on client and server, error messaging, saving and resu | plugins/anvilos-engineering/skills/form-and-workflow-engineering/SKILL.md |
| anvilos-engineering:frontend-engineering | Builds user interfaces: component structure, state and data loading, forms, loading/empty/error states, access | plugins/anvilos-engineering/skills/frontend-engineering/SKILL.md |
| anvilos-engineering:fullstack-wiring | Connects screens, forms, APIs, persistence and permissions end to end: traces each user action to its data and | plugins/anvilos-engineering/skills/fullstack-wiring/SKILL.md |
| anvilos-engineering:plan-canvas | Plan Canvas: the visual planning and delivery-coordination layer. (A) shows or publishes the read-only deliver | plugins/anvilos-engineering/skills/plan-canvas/SKILL.md |
| anvilos-engineering:product-discovery | Frames user problems, target segments, value hypotheses, scope, and outcome metrics. Use before committing to | plugins/anvilos-engineering/skills/product-discovery/SKILL.md |
| anvilos-engineering:requirements-engineering | Turns a request into testable requirements: actors, flows, rules, acceptance criteria, non-functional needs an | plugins/anvilos-engineering/skills/requirements-engineering/SKILL.md |
| anvilos-integrations:browser-automation | Uses browser automation for deterministic user journeys, screenshots, and UI validation. Use when browser-base | plugins/anvilos-integrations/skills/browser-automation/SKILL.md |
| anvilos-integrations:external-service-integration | Integrates third-party SaaS APIs (payments, email, messaging, CRM, storage, auth providers): sandbox-first dev | plugins/anvilos-integrations/skills/external-service-integration/SKILL.md |
| anvilos-integrations:github-integration | Connects GitHub repositories, branches, pull requests, checks, and issue workflows. Use for GitHub automation | plugins/anvilos-integrations/skills/github-integration/SKILL.md |
| anvilos-integrations:integration-engineering | Designs and builds integrations between systems: choosing sync or async patterns, contracts at the boundary, r | plugins/anvilos-integrations/skills/integration-engineering/SKILL.md |
| anvilos-integrations:integration-testing | Validates provider contracts, sandbox behavior, failure cases, and integration boundaries. Use to test externa | plugins/anvilos-integrations/skills/integration-testing/SKILL.md |
| anvilos-integrations:mcp-integration | Integrates Model Context Protocol (MCP) servers safely: discovering what is configured, choosing servers and s | plugins/anvilos-integrations/skills/mcp-integration/SKILL.md |
| anvilos-integrations:supabase-integration | Integrates Supabase database, Auth, Storage, Edge Functions, and security policies. Use for Supabase-backed ap | plugins/anvilos-integrations/skills/supabase-integration/SKILL.md |
| anvilos-integrations:tool-discovery | Discovers available CLI, MCP, connector, and plugin capabilities before selecting a tool. Use when an integrat | plugins/anvilos-integrations/skills/tool-discovery/SKILL.md |
| anvilos-integrations:vercel-integration | Integrates Vercel deployments, projects, environments, and deployment verification. Use for Vercel-based deliv | plugins/anvilos-integrations/skills/vercel-integration/SKILL.md |
| anvilos-integrations:webhook-engineering | Designs authenticated, replay-safe, idempotent webhook producers and consumers. Use when implementing webhook | plugins/anvilos-integrations/skills/webhook-engineering/SKILL.md |
| anvilos-operations:cloud-devops | Designs cloud environments, CI/CD, infrastructure configuration, containers, and deployment automation. Use fo | plugins/anvilos-operations/skills/cloud-devops/SKILL.md |
| anvilos-operations:database-migrations | Plans and runs schema and data migrations safely: backward-compatible expand/contract steps, backfills, lockin | plugins/anvilos-operations/skills/database-migrations/SKILL.md |
| anvilos-operations:deployment-release | Executes deployments safely: environment promotion, pre-deploy checks, progressive rollout, health verificatio | plugins/anvilos-operations/skills/deployment-release/SKILL.md |
| anvilos-operations:environment-configuration | Manages environment separation, configuration validation, and secret-handling practices. Use when changing run | plugins/anvilos-operations/skills/environment-configuration/SKILL.md |
| anvilos-operations:incident-response | Coordinates incident triage, containment, recovery, communication, and post-incident learning. Use when produc | plugins/anvilos-operations/skills/incident-response/SKILL.md |
| anvilos-operations:maintenance-operations | Keeps a running system healthy over time: dependency and runtime upgrades, certificate and secret expiry, data | plugins/anvilos-operations/skills/maintenance-operations/SKILL.md |
| anvilos-operations:observability-operations | Makes systems observable and operable: structured logs, metrics, traces, health checks, dashboards, service-le | plugins/anvilos-operations/skills/observability-operations/SKILL.md |
| anvilos-operations:release-management | Plans and coordinates a release: scope and versioning, release notes, operational readiness (rollback, monitor | plugins/anvilos-operations/skills/release-management/SKILL.md |
| anvilos-quality:accessibility-audit | Audits and fixes accessibility against WCAG 2.2 AA: semantics, keyboard and focus, contrast, forms, motion and | plugins/anvilos-quality/skills/accessibility-audit/SKILL.md |
| anvilos-quality:code-review | Independent review of a change against its task and requirements: correctness, regressions, security, data int | plugins/anvilos-quality/skills/code-review/SKILL.md |
| anvilos-quality:dependency-supply-chain | Reviews third-party dependencies and build inputs: known vulnerabilities, licences, pinning and lockfiles, pro | plugins/anvilos-quality/skills/dependency-supply-chain/SKILL.md |
| anvilos-quality:performance-engineering | Profiles and improves rendering, APIs, data access, resource use, and Core Web Vitals. Use when performance is | plugins/anvilos-quality/skills/performance-engineering/SKILL.md |
| anvilos-quality:privacy-data-governance | Reviews personal-data flows, minimization, retention, access, consent, and deletion obligations. Use when hand | plugins/anvilos-quality/skills/privacy-data-governance/SKILL.md |
| anvilos-quality:regression-analysis | Works out what a change could break beyond its own task (callers, shared modules, data, contracts, configurati | plugins/anvilos-quality/skills/regression-analysis/SKILL.md |
| anvilos-quality:release-quality-gates | Decides whether a delivery is ready to release using the Anvilos quality gates and computed readiness: what ea | plugins/anvilos-quality/skills/release-quality-gates/SKILL.md |
| anvilos-quality:reliability-review | Examines failure modes, timeouts, retries, idempotency, resilience, and recovery. Use for systems with importa | plugins/anvilos-quality/skills/reliability-review/SKILL.md |
| anvilos-quality:security-engineering | Reviews and hardens application security: authentication, authorization, input handling, secrets, session and | plugins/anvilos-quality/skills/security-engineering/SKILL.md |
| anvilos-quality:test-automation-engineering | Creates stable, maintainable automation suites and reliable test environments. Use when building or repairing | plugins/anvilos-quality/skills/test-automation-engineering/SKILL.md |
| anvilos-quality:testing-qa | Plans and runs risk-based testing: chooses the right test layer for each risk, writes deterministic tests, and | plugins/anvilos-quality/skills/testing-qa/SKILL.md |
| anvilos-quality:threat-modeling | Models how a system or feature could be attacked before or during design: assets, trust boundaries, data flows | plugins/anvilos-quality/skills/threat-modeling/SKILL.md |
| anvilos-seo:seo | Entry point for search visibility work: identifies the SEO question (technical, content, local, international, | plugins/anvilos-seo/skills/seo/SKILL.md |
| anvilos-seo:seo-agentic-readiness | Evaluates whether site content and interfaces are understandable and accessible to automated agents. Use for a | plugins/anvilos-seo/skills/seo-agentic-readiness/SKILL.md |
| anvilos-seo:seo-analytics | Interprets Search Console and analytics exports with dimensions, caveats, and actionable findings. Use when an | plugins/anvilos-seo/skills/seo-analytics/SKILL.md |
| anvilos-seo:seo-audit | Runs a structured site-wide SEO audit with evidence, severity, and prioritized actions. Use for site-wide audi | plugins/anvilos-seo/skills/seo-audit/SKILL.md |
| anvilos-seo:seo-backlinks | Analyzes supplied link data for authority, relevance, anchors, risks, and opportunities. Use when backlink dat | plugins/anvilos-seo/skills/seo-backlinks/SKILL.md |
| anvilos-seo:seo-competitor | Compares competing sites using supplied or accessible evidence without inventing traffic or ranking data. Use | plugins/anvilos-seo/skills/seo-competitor/SKILL.md |
| anvilos-seo:seo-content | Evaluates content usefulness, intent satisfaction, accuracy, originality, structure, and editorial quality. Us | plugins/anvilos-seo/skills/seo-content/SKILL.md |
| anvilos-seo:seo-content-brief | Creates evidence-informed briefs with audience, intent, questions, structure, sources, and differentiation. Us | plugins/anvilos-seo/skills/seo-content-brief/SKILL.md |
| anvilos-seo:seo-drift | Compares an established SEO baseline with current observations to identify material changes. Use for periodic | plugins/anvilos-seo/skills/seo-drift/SKILL.md |
| anvilos-seo:seo-ecommerce | Reviews product/category SEO, product data, faceted navigation, variants, and commerce schema. Use for e-comme | plugins/anvilos-seo/skills/seo-ecommerce/SKILL.md |
| anvilos-seo:seo-geo | Evaluates content structure and source quality for discoverability and citation in AI answer experiences. Use | plugins/anvilos-seo/skills/seo-geo/SKILL.md |
| anvilos-seo:seo-images | Reviews image discoverability, accessibility, formats, dimensions, and delivery performance. Use when optimizi | plugins/anvilos-seo/skills/seo-images/SKILL.md |
| anvilos-seo:seo-international | Reviews locale targeting, hreflang, language/country URLs, canonicals, and international content. Use for mult | plugins/anvilos-seo/skills/seo-international/SKILL.md |
| anvilos-seo:seo-keyword-research | Organizes keyword opportunities by intent, topic, business relevance, and evidence quality. Use for keyword re | plugins/anvilos-seo/skills/seo-keyword-research/SKILL.md |
| anvilos-seo:seo-local | Reviews local landing pages, business identity consistency, local schema, reviews, and local intent. Use for l | plugins/anvilos-seo/skills/seo-local/SKILL.md |
| anvilos-seo:seo-page | Audits one page for intent, metadata, structure, content, schema, UX, and internal links. Use for a specific U | plugins/anvilos-seo/skills/seo-page/SKILL.md |
| anvilos-seo:seo-programmatic | Plans safe, useful, non-doorway programmatic page systems with quality and indexation controls. Use for templa | plugins/anvilos-seo/skills/seo-programmatic/SKILL.md |
| anvilos-seo:seo-schema | Audits and specifies structured data with type selection, required properties, and validation. Use when evalua | plugins/anvilos-seo/skills/seo-schema/SKILL.md |
| anvilos-seo:seo-sitemap | Reviews XML sitemap integrity, coverage, indexability alignment, and discovery. Use for sitemap troubleshootin | plugins/anvilos-seo/skills/seo-sitemap/SKILL.md |
| anvilos-seo:seo-sxo | Connects search intent with page experience, task completion, trust, and conversion paths. Use when organic la | plugins/anvilos-seo/skills/seo-sxo/SKILL.md |
| anvilos-seo:seo-technical | Reviews crawlability, indexability, canonicals, robots, sitemaps, rendering, redirects, and technical signals. | plugins/anvilos-seo/skills/seo-technical/SKILL.md |
| anvilos-seo:seo-topic-clusters | Maps topical coverage, entities, internal links, and content clusters. Use for content architecture and topica | plugins/anvilos-seo/skills/seo-topic-clusters/SKILL.md |

## Commands

| Name | Description | Location |
|---|---|---|
| anvilos-core:audit | Discover the project and produce an evidence-backed discovery report (the spec's "discover"). | plugins/anvilos-core/commands/audit.md |
| anvilos-core:debt | Scan explicit shortcut/debt markers. | plugins/anvilos-core/commands/debt.md |
| anvilos-core:delivery | Start or continue an end-to-end delivery with the Anvilos Full Delivery Orchestrator. | plugins/anvilos-core/commands/delivery.md |
| anvilos-core:impact | Analyse what a proposed change will affect (Delivery Intelligence Q03). | plugins/anvilos-core/commands/impact.md |
| anvilos-core:improve | Run a delivery retrospective and propose engineering improvements (Delivery Intelligence Q10). | plugins/anvilos-core/commands/improve.md |
| anvilos-core:plan | Analyse a request and produce an approved delivery plan (no implementation). | plugins/anvilos-core/commands/plan.md |
| anvilos-core:resume | Resume an Anvilos delivery after an interruption. | plugins/anvilos-core/commands/resume.md |
| anvilos-core:status | Show where the active Anvilos delivery stands and what capabilities are available. | plugins/anvilos-core/commands/status.md |
| anvilos-domain-packs:domain | Route a product-domain engineering task. | plugins/anvilos-domain-packs/commands/domain.md |
| anvilos-engineering:canvas | Plan a visual feature with an annotatable canvas. | plugins/anvilos-engineering/commands/canvas.md |
| anvilos-engineering:design-handoff | Hand off a Claude Design canvas to code through a governed delivery, or check a handed-off canvas for changes. | plugins/anvilos-engineering/commands/design-handoff.md |
| anvilos-engineering:requirements | Create or refine requirements and acceptance criteria. | plugins/anvilos-engineering/commands/requirements.md |
| anvilos-engineering:wire | Connect screens, forms, APIs, and workflows end to end. | plugins/anvilos-engineering/commands/wire.md |
| anvilos-integrations:integrate | Plan or implement an integration. | plugins/anvilos-integrations/commands/integrate.md |
| anvilos-operations:incident | Structure an incident response. | plugins/anvilos-operations/commands/incident.md |
| anvilos-operations:release | Assess release readiness and prepare a deployment plan (never deploys). | plugins/anvilos-operations/commands/release.md |
| anvilos-quality:review | Review the current changes independently. | plugins/anvilos-quality/commands/review.md |
| anvilos-quality:security | Run a scoped, independent security review. | plugins/anvilos-quality/commands/security.md |
| anvilos-quality:test | Plan or run risk-based tests and record the results as evidence. | plugins/anvilos-quality/commands/test.md |
| anvilos-seo:audit | Run a site-wide SEO audit. | plugins/anvilos-seo/commands/audit.md |
| anvilos-seo:page | Review a single page for SEO. | plugins/anvilos-seo/commands/page.md |

## Native workflows

| Name | Description | Location |
|---|---|---|
| anvilos-core:brownfield-audit | Maps an existing application and produces a prioritized evidence-based remediation backlog. | plugins/anvilos-core/workflows/brownfield-audit.js |
| anvilos-core:feature-delivery | Coordinates discovery, architecture, design, implementation planning, quality gates, and handoff for a feature | plugins/anvilos-core/workflows/feature-delivery.js |
| anvilos-core:release-readiness | Collects quality and operational evidence and makes a recommendation; never deploys. | plugins/anvilos-core/workflows/release-readiness.js |
| anvilos-core:security-review | Coordinates threat modeling and independent read-only security review. | plugins/anvilos-core/workflows/security-review.js |
| anvilos-core:workflow-health | Checks an existing Anvilos workflow state and evidence for drift or incomplete gates. | plugins/anvilos-core/workflows/workflow-health.js |
| anvilos-engineering:architecture-review | Independently reviews architecture boundaries, data flow, risk, and decision quality. | plugins/anvilos-engineering/workflows/architecture-review.js |
| anvilos-engineering:fullstack-integration | Maps and verifies frontend-to-backend wiring for an approved module. | plugins/anvilos-engineering/workflows/fullstack-integration.js |
| anvilos-integrations:integration-readiness | Reviews the proposed provider/tool integration and its safe implementation prerequisites. | plugins/anvilos-integrations/workflows/integration-readiness.js |
| anvilos-operations:incident-triage | Structures incident information and coordinates safe triage; it does not execute risky remediation. | plugins/anvilos-operations/workflows/incident-triage.js |
| anvilos-quality:privacy-security-gate | Reviews privacy and security risk before a sensitive feature or release. | plugins/anvilos-quality/workflows/privacy-security-gate.js |
| anvilos-quality:quality-gate | Runs a risk-based review of implementation evidence and reports pass, conditional pass, or blocked. | plugins/anvilos-quality/workflows/quality-gate.js |
| anvilos-seo:seo-page-review | Reviews one requested page with focused technical, content, schema, and UX evidence. | plugins/anvilos-seo/workflows/seo-page-review.js |
| anvilos-seo:seo-site-audit | Coordinates evidence-based site SEO analysis with conditional specialists. | plugins/anvilos-seo/workflows/seo-site-audit.js |

## Playbooks

| Name | Description | Location |
|---|---|---|
| anvilos:architecture-review | Architecture Review | docs/anvilos/workflows/architecture-review.md |
| anvilos:brownfield-audit | Brownfield Application Audit | docs/anvilos/workflows/brownfield-audit.md |
| anvilos:bug-fix | Bug Fix Workflow | docs/anvilos/workflows/bug-fix.md |
| anvilos:feature-change | Existing Product Feature Change | docs/anvilos/workflows/feature-change.md |
| anvilos:feature-delivery | Feature Delivery | docs/anvilos/workflows/feature-delivery.md |
| anvilos:fullstack-integration | Full-Stack Integration | docs/anvilos/workflows/fullstack-integration.md |
| anvilos:fullstack-module-wiring | Full-Stack Module Wiring | docs/anvilos/workflows/fullstack-module-wiring.md |
| anvilos:greenfield-product | Greenfield Product Workflow | docs/anvilos/workflows/greenfield-product.md |
| anvilos:incident-response | Incident Response Workflow | docs/anvilos/workflows/incident-response.md |
| anvilos:incident-triage | Incident Triage | docs/anvilos/workflows/incident-triage.md |
| anvilos:integration | External Integration Workflow | docs/anvilos/workflows/integration.md |
| anvilos:integration-readiness | Integration Readiness | docs/anvilos/workflows/integration-readiness.md |
| anvilos:privacy-security-gate | Privacy and Security Gate | docs/anvilos/workflows/privacy-security-gate.md |
| anvilos:quality-gate | Quality Gate | docs/anvilos/workflows/quality-gate.md |
| anvilos:release | Release Workflow | docs/anvilos/workflows/release.md |
| anvilos:release-readiness | Release Readiness | docs/anvilos/workflows/release-readiness.md |
| anvilos:security-remediation | Security Remediation Workflow | docs/anvilos/workflows/security-remediation.md |
| anvilos:security-review | Security Review | docs/anvilos/workflows/security-review.md |
| anvilos:seo-audit | SEO Site Audit Workflow | docs/anvilos/workflows/seo-audit.md |
| anvilos:seo-page-review | SEO Page Review | docs/anvilos/workflows/seo-page-review.md |
| anvilos:seo-site-audit | SEO Site Audit | docs/anvilos/workflows/seo-site-audit.md |
| anvilos:skill-plugin-authoring | Skill and Plugin Authoring Workflow | docs/anvilos/workflows/skill-plugin-authoring.md |
| anvilos:workflow-health | Workflow Health | docs/anvilos/workflows/workflow-health.md |

## Hooks

| Name | Description | Location |
|---|---|---|
| anvilos-core:PreToolUse | PreToolUse hook | plugins/anvilos-core/hooks/hooks.json |
| anvilos-core:SessionStart | SessionStart hook | plugins/anvilos-core/hooks/hooks.json |
| anvilos-core:SubagentStart | SubagentStart hook | plugins/anvilos-core/hooks/hooks.json |

## Scripts

| Name | Description | Location |
|---|---|---|
| anvilos-core:scripts/hooks/pre-tool-guard.mjs |  | plugins/anvilos-core/scripts/hooks/pre-tool-guard.mjs |
| anvilos-core:scripts/hooks/session-start.mjs |  | plugins/anvilos-core/scripts/hooks/session-start.mjs |
| anvilos-core:scripts/hooks/subagent-start.mjs |  | plugins/anvilos-core/scripts/hooks/subagent-start.mjs |
| anvilos-seo:scripts/gsc_csv_summary.py |  | plugins/anvilos-seo/scripts/gsc_csv_summary.py |
| anvilos-seo:scripts/hreflang_audit.py |  | plugins/anvilos-seo/scripts/hreflang_audit.py |
| anvilos-seo:scripts/jsonld_audit.py |  | plugins/anvilos-seo/scripts/jsonld_audit.py |
| anvilos-seo:scripts/link_extract.py |  | plugins/anvilos-seo/scripts/link_extract.py |
| anvilos-seo:scripts/meta_audit.py |  | plugins/anvilos-seo/scripts/meta_audit.py |
| anvilos-seo:scripts/robots_audit.py |  | plugins/anvilos-seo/scripts/robots_audit.py |
| anvilos-seo:scripts/sitemap_audit.py |  | plugins/anvilos-seo/scripts/sitemap_audit.py |
| anvilos-seo:scripts/url_safety.py |  | plugins/anvilos-seo/scripts/url_safety.py |

## Templates

| Name | Description | Location |
|---|---|---|
| anvilos:adr |  | templates/adr.md |
| anvilos:implementation-plan |  | templates/implementation-plan.md |
| anvilos:incident-postmortem |  | templates/incident-postmortem.md |
| anvilos:plugin-authoring-checklist |  | templates/plugin-authoring-checklist.md |
| anvilos:release-checklist |  | templates/release-checklist.md |
| anvilos:requirements |  | templates/requirements.md |
| anvilos:seo-audit-report |  | templates/seo-audit-report.md |
| anvilos:test-plan |  | templates/test-plan.md |
| anvilos:threat-model |  | templates/threat-model.md |

## Overlapping names

| Kind | Name | Entries |
|---|---|---|
| command | audit | anvilos-core:audit, anvilos-seo:audit |
<!-- anvilos:generated:end -->
