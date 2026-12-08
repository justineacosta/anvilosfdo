---
name: form-and-workflow-engineering
description: >-
  Builds forms and multi-step workflows: field validation on client and server, error messaging, saving and resuming
  progress, permissions per step, state transitions and safe submission. Use for sign-up, checkout, onboarding, approvals,
  wizards and any data-entry flow.
---

# Form and Workflow Engineering

## Purpose
Let people enter data and move through multi-step processes without losing work, guessing what went wrong, or submitting twice, while the server stays the authority on what is valid and allowed.

## When to use
- A form with validation rules, conditional fields or file uploads.
- A multi-step flow (wizard, checkout, onboarding) or an approval workflow with states.
- Not for simple single-field interactions; not for the visual components themselves: use `anvilos-engineering:design-system-engineering`.

## Method
1. **List fields and rules:** type, required, format, range, cross-field rules (end date after start date), and server-only rules (uniqueness, stock).
2. **Define one validation schema** shared where possible between client and server; the server always re-validates.
3. **Model the workflow as states and transitions** (for example `draft → submitted → approved | rejected`), with who may trigger each transition.
4. **Design error behaviour:** inline field errors on blur or submit, a summary at the top for long forms with links to fields, and server errors mapped back to fields.
5. **Protect progress:** save drafts for long or multi-step flows; warn before leaving with unsaved changes; restore on return.
6. **Make submission safe:** disable or debounce repeat submits, use idempotency on the server, and show clear pending and success states.
7. **Enforce permissions per step and per transition** on the server.
8. **Test** valid, invalid, boundary and permission cases, plus a full-journey test for multi-step flows.

## Decision rules
- **Client validation is for usability; server validation is for correctness.** Both run.
- **Errors say what to do,** not only what's wrong ("Enter a date after 1 March", not "Invalid date").
- **Don't clear the form on error.**
- **Invalid state transitions are rejected on the server** with a clear error.
- **Long flows save progress;** losing ten minutes of input is a defect.
- **Ask only for what is needed;** optional fields are marked optional.

## Checklist
- [ ] Field and cross-field rules written down; server re-validates everything.
- [ ] Errors inline, specific and announced; summary for long forms.
- [ ] Input preserved on error; drafts saved for long flows.
- [ ] Double submission prevented on client and server.
- [ ] Workflow states and allowed transitions enforced on the server, with permissions.
- [ ] Accessible labels, required indicators and error associations.
- [ ] Tests for valid, invalid, boundary, permission and full-journey cases.

## Anti-patterns
- **Client-only validation.**
- **Generic "Something went wrong"** for validation errors.
- **Resetting the whole form** after a server error.
- **Status as a free string** that anything can set.
- **Submit buttons that can be clicked twice** to create duplicates.

## Verification and evidence
- Run form and workflow tests via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- Forms are UI: the accessibility gate applies; request an audit via `anvilos-quality:accessibility-audit`.
- Record business rules as requirements (`req add`, `kind: business-rule`) so each has a test.

## Example
Leave request workflow: states `draft → submitted → approved | rejected | cancelled`. Only the requester can submit or cancel; only their manager can approve or reject. Rules: end date ≥ start date (client and server); days requested ≤ remaining balance (server only, mapped back to the "End date" field). Drafts auto-save every 10 seconds. Submit is idempotent with a client-generated key. Tests cover each transition, an attempt by a non-manager to approve (403), and a balance overflow (field error).

## Handoffs
- Visual components and states → `anvilos-engineering:design-system-engineering`.
- Server rules and endpoints → `anvilos-engineering:backend-engineering`.
- End-to-end wiring → `anvilos-engineering:fullstack-wiring`.
- Accessibility → `anvilos-quality:accessibility-audit`.
