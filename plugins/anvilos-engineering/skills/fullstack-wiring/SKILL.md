---
name: fullstack-wiring
description: >-
  Connects screens, forms, APIs, persistence and permissions end to end: traces each user action to its data and back,
  removes mocks and dead controls, and proves workflows with real persistence. Use when a feature spans UI and backend, or
  when screens exist but don't work for real yet.
---

# Full-Stack Wiring

## Purpose
Make every visible control actually work: each user action reaches the right API, changes the right data under the right permissions, and the UI reflects the result, including failures.

## When to use
- A feature spans UI, API and data.
- Screens were built from mockups or a design handoff and still use sample data or placeholder handlers.
- Buttons, forms or links exist that do nothing or only work locally.
- Not for designing the API contract: use `anvilos-engineering:api-contract-design`.

## Method
1. **Inventory the controls:** list every button, link, form and interactive element on the in-scope screens.
2. **Trace each one:** user action → client handler → API call → server logic → data change → response → UI update. Write the trace as a table.
3. **Find the gaps:** missing endpoints, mocked responses, hard-coded data, unhandled errors, missing permission checks, and controls with no handler.
4. **Wire one journey at a time,** smallest complete slice first (for example "create order" from button to database and back).
5. **Handle every outcome in the UI:** success, validation error (shown on the field), permission denied, conflict, network failure.
6. **Remove mocks and sample data** from production paths; keep them only as test fixtures.
7. **Prove each journey with a test** that uses real persistence (a test database), not mocks of your own API.

## Decision rules
- **A control that can't be wired yet is hidden or disabled with a reason,** never left silently broken.
- **The server is the source of truth** for permissions and validation; the client mirrors them for usability.
- **Optimistic updates need rollback** on failure.
- **Sample content from designs** goes to fixtures (for example `fixtures/design/<screen>.json`), never into production code.
- **One journey fully working beats five half-wired.**

## Checklist
- [ ] Every in-scope control listed with its end-to-end trace.
- [ ] No mocked responses or hard-coded data in production paths.
- [ ] Every outcome (success, validation, permission, conflict, network) handled in the UI.
- [ ] Permissions enforced on the server for each action.
- [ ] Each journey has an end-to-end or integration test with real persistence.
- [ ] Unwired controls hidden or disabled with a reason.

## Anti-patterns
- **Dead buttons** that look clickable and do nothing.
- **Mocks left in production code** behind a flag that's always on.
- **Testing against mocks of your own backend** and calling the journey done.
- **Errors swallowed** so the UI shows success when the save failed.
- **Client-only permission checks.**

## Verification and evidence
- Run journey tests via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- Record the control trace table as an artifact or in the task result (`filesChanged`, `checksRun`).
- When screens came from a Claude Design canvas, compare against `design checklist <screen>` items for links and interactive behaviour.

## Example
Screen "Booking detail" has Reschedule, Cancel and Add note. Trace: Reschedule → `PATCH /bookings/:id` exists; Cancel → no endpoint (gap); Add note → handler logs to the console (mock). Plan: add `POST /bookings/:id/cancel` with an ownership check, replace the console handler with `POST /bookings/:id/notes`, show field errors and a conflict message when the slot was taken. Tests: integration tests for both endpoints and an end-to-end journey "cancel a booking" against the test database.

## Handoffs
- Contract design → `anvilos-engineering:api-contract-design`.
- Server implementation → `anvilos-engineering:backend-engineering`; UI → `anvilos-engineering:frontend-engineering`.
- Forms with complex validation → `anvilos-engineering:form-and-workflow-engineering`.
- Wiring agent → `anvilos-engineering:fullstack-wiring-engineer`.
