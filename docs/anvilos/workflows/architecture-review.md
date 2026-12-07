# Architecture Review

## Purpose
Independently assess a proposed or existing architecture for fit, correctness, security, operability, and unnecessary complexity.

## Procedure
1. Establish the review scope, system context, quality attributes, constraints, and known decisions.
2. Inspect actual repository structure, runtime topology, dependency graph, data flows, trust boundaries, and integration contracts.
3. Review component boundaries, coupling/cohesion, failure isolation, state ownership, consistency, scalability, and operability.
4. Review identity, authorization, tenant/data boundaries, secrets, privacy, and threat assumptions.
5. Compare credible alternatives only where a decision is material; state trade-offs and migration cost.
6. Identify risks with evidence, severity, likelihood, impact, and actionable mitigations.
7. Distinguish confirmed defects from design risks and hypotheses.
8. Produce an ADR or review report and a prioritized decision/remediation list.

## Gate conditions
Do not redesign working architecture merely for stylistic preference. Material architecture changes require user approval and a migration/rollback plan.
