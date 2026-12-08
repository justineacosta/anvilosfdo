---
name: product-management
description: >-
  Connects strategy to delivery: outcome-based goals, a roadmap of problems rather than features, prioritisation with
  stated criteria, feedback gathered and tagged by segment, clear decisions with their reasons, and results measured
  after launch. Use for product planning, prioritisation, roadmaps and product lifecycle decisions.
---

# Product Management

## Purpose
Make sure the team works on the most valuable problems, decides openly with stated reasons, and checks whether what shipped actually achieved its outcome.

## When to use
- Building or revising a roadmap, or choosing what to build next.
- Making a trade-off between features, quality work and technical debt.
- Reviewing results after a launch, or synthesising user feedback.
- Not for framing one new problem in depth: use `anvilos-engineering:product-discovery`. Not for detailed requirements: use `anvilos-engineering:requirements-engineering`.

## Method
1. **Set outcome goals:** a few measurable outcomes for the period (for example "raise week-4 retention from 32% to 38%"), linked to the business goal.
2. **Build the opportunity list:** problems and opportunities from research, feedback, data and the team, each linked to an outcome.
3. **Prioritise with stated criteria:** for example reach × impact × confidence ÷ effort, or cost of delay; show the scores and the assumptions behind them.
4. **Shape the roadmap** as now, next and later, written as problems to solve; commit firmly only to "now".
5. **Gather feedback continuously:** tag it by segment, problem and frequency; separate what users ask for from the problem underneath.
6. **Record decisions:** what was decided, the options considered, the reason, and what would change the decision.
7. **Balance the portfolio:** reserve capacity for reliability, security and debt, not only features.
8. **Review results:** after launch, compare the outcome metric with the goal, share what was learned, and adjust the roadmap.

## Decision rules
- **Outcomes over output:** shipping a feature isn't success; moving the metric is.
- **Show the prioritisation maths;** opinions without criteria go back for evidence.
- **Saying no is part of the job;** every yes has a cost elsewhere.
- **Commit to near-term work, stay flexible further out.**
- **Close the loop:** every launch gets a results review.

## Checklist
- [ ] Outcome goals measurable and linked to the business.
- [ ] Opportunities linked to outcomes.
- [ ] Prioritisation criteria and scores visible.
- [ ] Roadmap written as problems, by horizon.
- [ ] Feedback tagged by segment and problem.
- [ ] Decisions recorded with reasons.
- [ ] Capacity reserved for quality work; post-launch results reviewed.

## Anti-patterns
- **Roadmaps as dated feature lists** promised a year out.
- **Building whatever the loudest customer asked for.**
- **Prioritising by gut** with no stated criteria.
- **Never revisiting** shipped features' results.
- **Zero capacity for reliability and debt.**

## Verification and evidence
- Register the roadmap and decision records via `anvilos-core:delivery-orchestrator` as artifacts (`artifact add`, type `other` or `adr`).
- Post-launch reviews cite the metric source, dates and comparison to the goal.
- Delivery scope for a chosen item flows into the orchestrator's Q01 and Q02 answers once the user agrees.

## Example
Quarter goal: raise week-4 retention from 32% to 38%. Feedback tagged by segment shows small teams churn after failing to invite colleagues. Scored opportunities: "invite flow redesign" (reach 2,000, impact 2, confidence 70%, effort 3 weeks → score 933) beats "dark mode" (score 300). The roadmap puts the invite redesign in "now", dark mode in "later", and 20% capacity for reliability. Six weeks after launch, retention for new small teams is 36%; the review notes the gain and the remaining gap.

## Handoffs
- Framing a new problem → `anvilos-engineering:product-discovery`.
- Requirements for the chosen item → `anvilos-engineering:requirements-engineering`.
- Experiments and measurement → `anvilos-domain-packs:growth-marketing-engineering`.
- Product analysis agent → `anvilos-engineering:product-analyst`.
