---
name: product-discovery
description: >-
  Frames a product problem before building: who has it, how they solve it today, what outcome would show success, the
  riskiest assumptions and the cheapest way to test them, and what is out of scope. Use before committing to a new
  product, a major feature or a change of direction.
---

# Product Discovery

## Purpose
Make sure the team is solving a real problem for specific people, with a measurable outcome and the riskiest assumptions tested before large investment.

## When to use
- A new product, major feature or significant redesign is proposed.
- The request is a solution ("add a dashboard") without a clear problem or user.
- Success can't yet be measured, or stakeholders disagree on what the feature is for.
- Not for turning an agreed direction into testable requirements: use `anvilos-engineering:requirements-engineering`. Not for ongoing roadmap and prioritisation: use `anvilos-domain-packs:product-management`.

## Method
1. **State the problem in the user's terms:** who (a specific segment), what they're trying to do, what gets in the way, and how often.
2. **Gather evidence:** existing research, support tickets, analytics, interviews or usage data that the user supplies. Label each claim as evidence or assumption.
3. **Describe today's workaround** and what it costs the user (time, money, errors).
4. **Define the outcome:** one primary metric that would show the problem is solved (for example "time to first invoice under 5 minutes for new accounts") and guardrail metrics that must not get worse.
5. **List assumptions** across four risks: value (will they want it), usability (can they use it), feasibility (can we build it) and viability (does it work for the business). Rank by risk × uncertainty.
6. **Plan the cheapest test** for the top assumptions: interviews, a prototype, a fake door, a concierge version or a spike, with a pass/fail threshold set in advance.
7. **Set scope:** the smallest version that tests the outcome, explicit non-goals, and what would make you stop.
8. **Write a one-page discovery brief** and agree it with the user before requirements start.

## Decision rules
- **No named user, no feature.** "Everyone" is not a segment.
- **Evidence and assumptions are labelled separately;** never present a guess as research.
- **Set success thresholds before testing,** not after seeing results.
- **Test the riskiest assumption first,** even if it's not the most interesting one.
- **Discovery can end in "don't build it";** that's a valid, valuable outcome.

## Checklist
- [ ] Problem, segment and frequency stated.
- [ ] Evidence and assumptions labelled.
- [ ] Current workaround and its cost described.
- [ ] Primary outcome metric and guardrails defined.
- [ ] Assumptions ranked; top ones have tests with thresholds.
- [ ] Smallest scope and non-goals written.
- [ ] Brief agreed with the user.

## Anti-patterns
- **Starting from the solution** and back-filling a problem.
- **Vanity metrics** (page views, sign-ups) instead of outcome metrics.
- **Asking users "would you use this?"** and treating yes as evidence.
- **Building the full feature as the experiment.**
- **Moving the success threshold** after results arrive.

## Verification and evidence
- Register the discovery brief via `anvilos-core:delivery-orchestrator`: `artifact add` with type `discovery-report`.
- The brief feeds the Q01 (what) and Q02 (why) answers; the orchestrator records them after the user agrees.
- Test results (interview notes, prototype sessions, experiment data) are attached as written or manual evidence, with sources and dates.

## Example
Request: "Add a reporting dashboard." Discovery finds the real users are agency owners who export data to spreadsheets every Monday to answer one question: which clients are over budget. Outcome: owners identify over-budget clients in under 2 minutes, without exporting. Riskiest assumption: owners will trust an in-app number over their spreadsheet. Test: a clickable prototype with five owners, passing if four would stop exporting. Scope: one "over budget" list with alerts; non-goal: a general dashboard builder.

## Handoffs
- Requirements and acceptance criteria → `anvilos-engineering:requirements-engineering`.
- Roadmap and prioritisation → `anvilos-domain-packs:product-management`.
- Ideas and approach exploration → `anvilos-core:brainstorming`.
- Product analysis agent → `anvilos-engineering:product-analyst`.
