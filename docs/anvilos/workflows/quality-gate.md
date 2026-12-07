# Quality Gate

## Purpose
Determine whether a scoped change meets its functional, regression, security, accessibility, and maintainability requirements.

## Procedure
1. Confirm the change scope, acceptance criteria, risk level, and required checks.
2. Inspect the diff and identify affected interfaces, data, permissions, and failure modes.
3. Discover project-defined lint, typecheck, unit, integration, API, E2E, build, and security commands.
4. Run relevant checks safely; report command, environment, exit status, and observed result.
5. Review tests for meaningful assertions and coverage of success, failure, edge, and permission cases.
6. Obtain independent read-only review for material security or architectural risk.
7. Classify findings as blocker, high, medium, low, or informational, with evidence and remediation.
8. Return **pass**, **conditional pass**, or **blocked**; list unrun checks and residual risks.

## Gate conditions
A passing build is not a passing quality gate. Never suppress or misreport existing test failures. Do not approve a critical unresolved finding by averaging it with passing checks.
