# Brainstorming

## Purpose
Settle intent before building: what the user wants, for whom, why, and what would make it a failure, so the many small decisions during the work go the way they would choose.

## Fallback
Prefer an installed skill named `brainstorming` (for example superpowers'). This file is the stand-alone method, loaded through `anvilos-core:engineering-methods` when none is installed.

## Method
1. **Look before asking:** read the request, project instructions and relevant code so you never ask what the project already answers.
2. **Echo the request** in your own words, including what you found that bears on it (constraints, conflicts, a cheaper path).
3. **Ask the most important open question first,** one at a time, each with your recommendation and why. Through the user's preferred question tool when one exists.
4. **Cover the ground** as answers come: goal and success, non-goals and anti-goals, users, edge cases, and what's out of scope.
5. **Lay out two or three approaches** with trade-offs; recommend one and let the user choose.
6. **Write a short design** (a few lines for small changes, a design doc for projects) and get explicit approval before building.

## Checklist
- [ ] Project context read before the first question.
- [ ] Intent and "why" understood, in the user's words.
- [ ] Questions asked one at a time, with recommendations.
- [ ] Approaches compared; the user chose one.
- [ ] Design written and approved before implementation.
- [ ] Decisions made on the user's behalf stated as such.

## Verification and evidence
- In a delivery, record the agreed scope as requirements via the engine (`node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" req add …`) and answer Q01/Q02 before asking for scope approval.
- Approval is recorded only with the user's own words (`approve scope --statement "…"`).

## Handoffs
- Turning the design into tasks → `writing-plans` (installed, else [engineering-methods](writing-plans.md)).
- Requirements detail → `anvilos-engineering:requirements-engineering`.
- Product framing → `anvilos-engineering:product-discovery`.
