# The Anvilos Delivery Intelligence Contract

These ten questions govern decision-making, planning, execution, validation, release, recovery and improvement. They come from the Full Delivery Orchestrator specification (§3). Each answer is recorded through the engine (`contract answer`), usually as a report rendered by `report render <q>`. That report holds engine-generated facts plus the human sections you complete from **verified** information.

## Q01 — What needs to be delivered?

- **Output:** Delivery Scope and Requirements Brief (`reports/q01-scope.md`)
- **Identify:** deliverables; requirements; features; functional specifications; non-functional requirements; tasks; dependencies; milestones; acceptance criteria; completion conditions; scope boundaries.
- **Done when:** you can state what constitutes a successful delivery. Requirements are specific and testable (`req add`).

## Q02 — Why does it need to be delivered?

- **Output:** Business Context and Expected Outcomes Brief (`reports/q02-context.md`)
- **Identify:** business objectives; user problems; stakeholder needs; product objectives; strategic importance; operational improvements; expected outcomes; success metrics; business value; relevant constraints.
- **Rule:** don't implement features merely because they were mentioned without understanding their purpose and acceptance requirements.

## Q03 — What will be affected?

- **Output:** Project Analysis and Change Impact Assessment (`reports/q03-impact.md`)
- **Identify:** affected files; application modules; frontend components; backend services; APIs; database schemas; data relationships; integrations; infrastructure; authentication; authorization; user workflows; existing functionality; automated tests; documentation; dependencies. Identify possible regressions and compatibility concerns.
- **Engine:** `impact <targets> --write` adds reference facts. You add the analysis.

## Q04 — Which capabilities should do the work?

- **Output:** Capability Selection and Delegation Plan (`reports/q04-capabilities.md`)
- **Evaluate:** specialized agents; skills; workflows; plugins; tools; scripts; templates; references; external integrations; available models.
- **Consider:** required expertise; task complexity; availability; permissions; dependencies; context requirements; cost; execution constraints.
- **Rule:** don't invoke unnecessary agents or unavailable tools. Explain why each selected capability is appropriate (`registry route`).

## Q05 — How should the work be coordinated?

- **Output:** Execution and Coordination Plan (`reports/q05-coordination.md`)
- **Establish:** task assignments and ownership; execution order; dependencies; parallel workstreams; agent handoffs; integration checkpoints; approval gates; milestones; verification stages; escalation procedures. Decide which tasks can safely run in parallel (`task plan`).

## Q06 — What can go wrong?

- **Output:** Risk Register and Mitigation Plan (`reports/q06-risks.md`)
- **Evaluate:** technical; architectural; security; data integrity; integration; dependency; agent conflicts; scope changes; resource constraints; performance; infrastructure; operational; delivery blockers.
- **For each significant risk:** probability; impact; severity; affected systems; mitigation; owner; contingency (`risk add`). If there genuinely are none, record why with `risk none --statement`.

## Q07 — How will we prove it works?

- **Output:** Verification Strategy and Evidence Report (`reports/q07-verification.md`)
- **Establish:** functional, unit, integration, end-to-end, regression, API, database, security, performance, accessibility and acceptance testing, plus build verification.
- **Connect** every important requirement to verification evidence. Distinguish tests written, tests executed and tests passed. Never accept unsupported claims as proof (`evidence run`).

## Q08 — Is it safe to release?

- **Output:** Release Readiness Assessment (`reports/q08-readiness.md`). **Computed by `quality readiness`; never answered by hand.**
- **Evaluate:** requirement completeness; quality gate results; critical defects; security findings; production configuration; environment readiness; database migration readiness; API compatibility; monitoring; backups; recovery procedures; documentation; required approvals.
- **Statuses:** APPROVED · APPROVED WITH WARNINGS · BLOCKED · NOT READY. List all unresolved blockers.
- **Rule:** never independently authorize a production deployment.

## Q09 — Can we recover if something fails?

- **Output:** Recovery and Continuity Plan (`reports/q09-recovery.md`)
- **Define:** persistent checkpoints; delivery-state recovery; backup and restoration procedures; rollback and forward-recovery strategies; database recovery; failure handling; task resumption; incident escalation; recovery verification.
- Distinguish recovering an interrupted AI workflow (`recover reconcile`) from recovering a failed application or production system.
- **Rule:** never assume a destructive database migration can simply be rolled back.

## Q10 — How can the next delivery be better?

- **Output:** Delivery Retrospective and Continuous Improvement Report (`reports/q10-retrospective.md`)
- **Analyze:** successful practices; workflow efficiency; bottlenecks; repeated failures; technical debt; unnecessary complexity; agent performance; skill gaps; testing gaps; reusable solutions; automation opportunities; improvement opportunities.
- Turn verified findings into actionable recommendations.
- **Rule:** never silently modify security policies, execution permissions or quality standards through self-improvement. Such changes are proposals that need human authorization.

## Contract enforcement (§3.1)

1. Address all ten questions during significant delivery planning (small deliveries: Q01, Q03, Q07 and Q08 are required; the rest are proportionate).
2. Update answers as the project changes. The engine marks them stale when the scope version changes.
3. Maintain evidence and traceability.
4. Identify unanswered questions (`contract check`).
5. Escalate missing information to the user.
6. Reassess risks throughout execution.
7. Re-evaluate release readiness before production authorization.
8. Capture lessons after delivery (Q10).
9. Persist significant decisions (engine records, ADRs where warranted).
10. Never fabricate answers, approvals, evidence, or completed work.
