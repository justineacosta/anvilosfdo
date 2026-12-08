---
name: threat-modeling
description: >-
  Models how a system or feature could be attacked before or during design: assets, trust boundaries, data flows, STRIDE
  threats and abuse cases, turned into mitigations and recorded risks. Use for new systems, auth or payment flows, multi-tenant
  data, integrations, or any high-risk delivery.
---

# Threat Modeling

## Purpose
Find the ways a design could be abused while changes are still cheap, and turn each credible threat into a mitigation, a test, or an explicitly accepted risk.

## When to use
- A new system, service or major feature is being designed (architecture phase).
- A change crosses a trust boundary: new external integration, public endpoint, file upload, payment, admin capability, tenant data.
- The delivery is high or critical risk.
- Not for line-by-line code review of a finished change: use `anvilos-quality:security-engineering`.

## Method
1. **Scope and assets.** State what is being modelled and list the assets worth protecting (personal data, money movement, credentials, availability, reputation).
2. **Draw the data flow.** Actors, processes, data stores and external systems, with arrows for data flows. Mark **trust boundaries** wherever data crosses from less-trusted to more-trusted (browser → API, partner → webhook, tenant A → shared store).
3. **Enumerate threats per element using STRIDE:** Spoofing (identity), Tampering (data or code), Repudiation (no audit trail), Information disclosure, Denial of service, Elevation of privilege. Concentrate on flows that cross a boundary.
4. **Add abuse cases** from the business side: what would a fraudster, a curious tenant or a disgruntled insider try?
5. **Rate each threat** by likelihood and impact (the engine's risk scale: low, medium, high, critical).
6. **Choose a response:** mitigate (control + test), transfer, avoid (change the design), or accept (with the user's decision recorded).
7. **Record** the model as a report and each significant threat as a risk with its mitigation.

## Decision rules
- **Every trust boundary gets at least spoofing, tampering and disclosure considered,** even if the answer is "not applicable because…".
- **Mitigations must be testable:** "validate the webhook HMAC and reject requests older than 5 minutes" beats "secure the webhook".
- **High or critical threats need a mitigation before release** or an explicit, user-approved acceptance; unmitigated high/critical risks block readiness in the engine.
- **Prefer design changes over compensating controls** when the threat is structural (for example, don't put tenant data in a shared bucket and then try to police access).
- **Re-model when the design changes;** a stale model is worse than none.

## Checklist
- [ ] Assets listed and ranked.
- [ ] Data-flow diagram with trust boundaries.
- [ ] STRIDE considered for every boundary-crossing flow.
- [ ] Business abuse cases listed.
- [ ] Each threat rated and given a response.
- [ ] Mitigations are concrete and testable.
- [ ] Significant threats recorded as risks; accepted risks carry the user's decision.

## Anti-patterns
- **Generic threat lists** copied from the internet, not tied to this system's flows.
- **Only thinking about outside attackers;** insiders, tenants and compromised partners are often likelier.
- **Mitigation = "use HTTPS"** for everything.
- **Modelling once and never again** after the design moves.
- **Silently accepting high risks** without the user's words.

## Verification and evidence
- Write the model to the delivery's reports (for example `reports/threat-model.md`) and register it via `anvilos-core:delivery-orchestrator` with `artifact add` (type `security-report`).
- Record each significant threat via `anvilos-core:delivery-orchestrator`: `risk add` with probability, impact and mitigation; link mitigations to tasks so their tests become evidence.
- When used as the security review for a design, record `evidence record` with `kind: "review"`, `gate: "security"` and findings for unmitigated threats.

## Example
A webhook from a payment provider updates order status. Boundary: provider → `/webhooks/payments`. Threats: spoofed requests (S) → verify the provider's signature; replayed events (T) → reject old timestamps and store event IDs to ignore duplicates; secret in logs (I) → never log raw headers. Abuse case: a customer replays a "paid" event for another order → the order is looked up by the provider's payment ID, never by an ID in the payload. Three risks are recorded; each mitigation becomes a task with a test.

## Handoffs
- Per-change verification of the mitigations → `anvilos-quality:security-engineering` (agent `anvilos-quality:security-reviewer`).
- Independent modelling → agent `anvilos-quality:threat-modeler`.
- Architecture changes → `anvilos-engineering:architecture-planning`.
- Personal-data threats → `anvilos-quality:privacy-data-governance`.
