# Delivery lifecycle and paths

The engine picks a **delivery path** from the classification (`delivery classify`). Only the phases in that path apply, and skipping the rest is expected (spec §4, §10). Within a phase, use the listed skills only when they're relevant and available (`registry route`).

## Phases

| Phase | Purpose | Deliverables | Typical skills/agents | Engine |
|---|---|---|---|---|
| 00-intake | Understand the request; classify; choose the path | Intake summary and recommended path | brainstorming (installed first) | `delivery classify`, `delivery init`, `project discover` |
| 01-discovery | Repository and system assessment; research; feasibility; risks | Discovery report, assumptions, constraints, initial risk register | application-audit, codebase-scout, product-discovery | `impact --write`, `risk add`, Q03, Q06 |
| 02-requirements | Product definition, user stories, acceptance criteria, MVP, scope boundaries | Approved requirements specification | requirements-engineering, product-analyst | `req add`, Q01, Q02, **scope gate** |
| 03-architecture | System, data, API, infrastructure and security architecture; ADRs | Architecture docs, ADRs, API/data specs | architecture-planning, api-contract-design, database-engineering, threat-modeling, system-architect | **architecture gate** (large) |
| 04-design | UX/UI, flows, states, accessibility, design-to-code handoff | Approved design specification | plan-canvas, claude-design-handoff (screens from a Claude Design canvas: `design import`), design-system-engineering, ux-design-reviewer | `artifact add` (design-mockup) or `design import`, **design gate**; with a canvas, the `design-fidelity` quality gate |
| 05-planning | Work breakdown, owners, dependencies, critical path, verification criteria | Approved implementation plan | writing-plans (installed first), workflow-planner, plan-reviewer | `task add`, `task plan`, Q04–Q07 (and Q09), **implementation gate** |
| 06-implementation | Bounded, owned tasks with TDD | Implemented, integrated features | frontend/backend/fullstack engineering, test-driven-development | `budget dispatch`, `task start/submit/complete` |
| 07-qa | Unit, integration, e2e, regression, accessibility, build | QA and test evidence | testing-qa, qa-architect, test-engineer, code-reviewer | `evidence run`, `evidence record`, `quality evaluate` |
| 08-security | Independent security and performance review | Security and performance assessment | security-engineering, threat-modeling, performance-engineering, security-reviewer | review evidence (gate security), findings |
| 09-release | Environment, migrations, CI/CD, monitoring, rollback, readiness | Release preparation package | release-management, deployment-release, release-manager | `quality readiness`, Q08, Q09, **release gate**, `approve --op deploy --target <env> --statement "<user's words>"` |
| 10-handoff | Documentation and handoff | Delivery documentation and final report | documentation-handoff, documentation-specialist | `report render final`, `canvas render` |
| 11-improvement | Retrospective and improvement plan | Retrospective report | delivery-retrospective | Q10, `delivery complete` |

## Paths (engine data: `engine/data/delivery-paths.json`)

| Path | Phases | Used for |
|---|---|---|
| bug-fix | 00, 01, 06, 07, 10 | Defects: reproduce, root cause, regression test, fix, verify |
| feature-change | 00, 01, 02, 03, 05, 06, 07, 08, 10, 11 | Enhancing an existing product (brownfield) |
| feature-delivery | 00–08, 10, 11 (no 09) | A new feature, greenfield-style |
| greenfield-product | 00–11 | New SaaS, e-commerce, CRM, CMS, enterprise, internal, government or AI products |
| refactor | 00, 01, 03, 05, 06, 07, 10 | Structural change that preserves behaviour |
| ui-redesign | 00, 01, 02, 04, 05, 06, 07, 10, 11 | Frontend apps and redesigns |
| api-development | 00, 01, 02, 03, 05, 06, 07, 08, 10 | APIs and backend services |
| database-migration | 00, 01, 03, 05, 06, 07, 08, 09, 10 | Schema or data migrations (Q09 required; never assume reversibility) |
| security-review | 00, 01, 08, 10 | Security assessments |
| performance | 00, 01, 05, 06, 07, 10 | Performance improvements |
| dependency-upgrade | 00, 01, 05, 06, 07, 08, 10 | Controlled upgrades (assess changelogs, test, validate builds) |
| release-preparation | 00, 07, 08, 09, 10 | Release readiness and deployment planning |
| maintenance | 00, 01, 05, 06, 07, 10 | Maintenance and infrastructure changes |
| challenge | 00, 06, 07, 10 | Timed challenges (prediction, algorithmic or build-a-system) started with `challenge start`, not `delivery init`: only the scope gate, only Q01 required, the `challenge-integrity` quality gate, a deadline clock and `delivery complete` without Q10 |

Human-readable phase contracts for many paths live in the Anvilos repository's `docs/anvilos/workflows/` playbooks. Native workflow modules (for example `anvilos-core:feature-delivery`) can speed up parallel analysis when the Workflow tool is available and the user has opted in. Record their outputs as evidence produced by the agents that ran.
