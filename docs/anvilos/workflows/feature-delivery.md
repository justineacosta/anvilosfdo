# Feature Delivery

## Purpose
Deliver a scoped product or application feature from clarified requirements through verified handoff.

## Phases
1. **Clarify** — establish user outcome, actors, constraints, success measures, edge cases, and out-of-scope items. Ask one consequential question at a time when a decision remains open.
2. **Inspect** — read project instructions, relevant code, architecture, existing workflows, tests, and Git state. Identify existing behavior before proposing change.
3. **Design** — use Plan Canvas when UX alternatives materially affect the decision; otherwise record a concise technical/design note. Separate confirmed decisions from assumptions.
4. **Plan** — define dependencies, touched modules, data/API contracts, security/privacy implications, acceptance criteria, test strategy, and rollback needs.
5. **Approve** — obtain user approval for material design, architecture, scope, or risky operations before implementation.
6. **Implement** — execute bounded tasks, use test-first where practical, delegate independent work only with explicit ownership and shared contracts.
7. **Integrate** — wire screens, forms, APIs, persistence, permissions, and workflows; remove unintended mocks and dead controls.
8. **Verify** — run relevant unit, integration, E2E, accessibility, security, and regression checks based on risk. Record actual evidence.
9. **Handoff** — update docs, workflow state, known limitations, operational notes, and next steps.

## Gate conditions
Do not mark complete without acceptance evidence. Do not perform external writes, destructive migrations, credential changes, or production deployment without explicit approval.
