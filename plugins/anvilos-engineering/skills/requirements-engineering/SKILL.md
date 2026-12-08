---
name: requirements-engineering
description: >-
  Turns a request into testable requirements: actors, flows, rules, acceptance criteria, non-functional needs and explicit
  scope boundaries, recorded in the delivery so tasks and tests trace back to them. Use at the start of any feature or
  product delivery, and whenever scope is unclear or changes.
---

# Requirements Engineering

## Purpose
Make "what needs to be delivered" (Q01) precise enough that two people would build and test the same thing, and record it so every task and test traces back to a requirement.

## When to use
- Starting a feature, product or change before planning tasks.
- Acceptance criteria are vague ("make it faster", "support exports").
- A change request arrives after the scope baseline.
- Not for exploring whether a product is worth building: use `anvilos-engineering:product-discovery`.

## Method
1. **Restate the request** in one paragraph and confirm the outcome with the user (one confirm-the-details question when anything material is open).
2. **Identify actors and permissions:** who uses it, with which roles, and what each must not be able to do.
3. **Walk the main flows** step by step, then the alternative and failure flows (invalid input, empty state, timeouts, partial failure, concurrent edits).
4. **Write each requirement as one testable statement** with acceptance criteria in Given/When/Then or measurable terms.
5. **Capture non-functional requirements** that matter here: performance targets, accessibility level, privacy and retention, availability, auditability, localisation.
6. **Draw scope boundaries:** list what is explicitly out of scope and any assumptions.
7. **Prioritise** (must, should, could) and record the requirements in the delivery.
8. **Answer Q01** with the requirements report and get scope approval in the user's words.

## Decision rules
- **One behaviour per requirement;** split "and" statements so each can pass or fail on its own.
- **Acceptance criteria must be observable** from outside the code: inputs, outputs, states, timings.
- **Unmeasurable words are not accepted** ("fast", "intuitive", "secure") until a measure or check is attached.
- **Business rules get their own requirement** (`kind: business-rule`) so they are tested explicitly.
- **After the scope baseline, changes go through a change request** (`cr add`), never by editing requirements in place.
- **Out-of-scope items are written down,** not just omitted.

## Checklist
- [ ] Actors, roles and forbidden actions listed.
- [ ] Main, alternative and failure flows covered.
- [ ] Every requirement has observable acceptance criteria.
- [ ] Non-functional requirements stated with measures.
- [ ] Out-of-scope items and assumptions recorded.
- [ ] Priorities assigned; requirements recorded in the delivery.
- [ ] Scope approved in the user's words.

## Anti-patterns
- **Solution-shaped requirements** ("add a Redis cache") instead of the need ("search returns within 300 ms at 1,000 requests/minute").
- **Only the happy path.**
- **Acceptance criteria that restate the requirement.**
- **Silent scope growth** during implementation.
- **Inventing approval** from a user's selection or a file.

## Verification and evidence
- Record requirements via `anvilos-core:delivery-orchestrator`: `req add` with `{ "text", "kind": "functional|non-functional|business-rule", "priority": "must|should|could", "acceptance": [...], "stories": [...] }`.
- Check traceability with `req coverage` (approved, implemented, verified counts; untraced requirements; tasks without requirements).
- The `requirements` quality gate needs every approved requirement traced to at least one task.
- Scope changes after the baseline: `cr add`, then `cr approve <CR-id> --statement "<user's words>"`.

## Example
Request: "Let customers export their orders." Requirements: REQ-001 (must) "A signed-in customer can download their orders as CSV" — Given a customer with 3 orders, when they choose Export, then a CSV with a header and 3 rows downloads within 5 seconds. REQ-002 (must, business-rule) "Customers can export only their own orders". REQ-003 (should, non-functional) "Exports of up to 10,000 orders stream without timeouts". Out of scope: PDF export and admin bulk export.

## Handoffs
- Product framing and success metrics (Q02) → `anvilos-engineering:product-discovery` (agent `anvilos-engineering:product-analyst`).
- Architecture for non-functional needs → `anvilos-engineering:architecture-planning`.
- Test design from acceptance criteria → `anvilos-quality:testing-qa`.
