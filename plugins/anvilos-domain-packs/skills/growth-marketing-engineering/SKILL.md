---
name: growth-marketing-engineering
description: >-
  Builds measurable growth systems: a documented tracking plan with typed events, consent-aware analytics, experiments
  with stable assignment, pre-set metrics and enough sample size, feature flags with kill switches, attribution and
  lifecycle messaging hooks. Use for marketing technology, analytics instrumentation and growth experiments.
---

# Growth and Marketing Engineering

## Purpose
Measure what users do and test changes properly, so growth decisions rest on reliable data collected with consent.

## When to use
- Adding analytics events, conversion tracking or attribution.
- Running A/B tests or feature-flagged rollouts.
- Building onboarding, referral or lifecycle messaging features.
- Not for warehouse modelling of the resulting data: use `anvilos-domain-packs:data-engineering-analytics`. Not for writing marketing copy.

## Method
1. **Write the tracking plan first:** each event's name (consistent `object_action` style), trigger, properties with types, owner and the question it answers.
2. **Implement events against the plan,** server-side for business-critical events (purchases, sign-ups) and client-side for interaction events; test that each fires once with the right properties.
3. **Respect consent:** no non-essential tracking before consent where law or project policy requires it (if unsure, ask the user and default to asking for consent first); no personal data in event properties; honour opt-outs everywhere.
4. **Design experiments properly:** a hypothesis, one primary metric and guardrail metrics, the minimum detectable effect, the sample size and duration, all decided before launch.
5. **Assign users stably** (hash of a stable ID), log exposures, and keep a kill switch.
6. **Analyse honestly:** run to the planned sample size, check for sample-ratio mismatch, and report the effect with its confidence interval, including null results.
7. **Wire lifecycle messages** through the messaging provider's API with frequency caps and unsubscribe handling; never send real messages from tests.
8. **Clean up:** remove finished experiments and stale flags, and update the tracking plan.

## Decision rules
- **No event without a question it answers.**
- **Decide the metric and sample size before looking at results;** stopping early on a good day is not a result.
- **Guardrails can veto a win:** a conversion gain that raises refunds or unsubscribes isn't a win.
- **Consent and privacy rules are requirements,** not optimisation targets.
- **Flags have owners and removal dates.**

## Checklist
- [ ] Tracking plan documents every event and property.
- [ ] Events tested to fire once with correct types.
- [ ] Consent and opt-out respected; no personal data in properties.
- [ ] Experiment hypothesis, metrics, sample size and duration set before launch.
- [ ] Stable assignment, exposure logging and kill switch.
- [ ] Results reported with intervals, including nulls.
- [ ] Finished flags and experiments removed.

## Anti-patterns
- **Tracking everything** "in case it's useful".
- **Peeking daily** and stopping when it looks significant.
- **Emails or names in event properties.**
- **Experiments without a guardrail metric.**
- **Flags that live forever.**

## Verification and evidence
- Test event firing, properties and consent behaviour via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- Register the experiment plan (hypothesis, metrics, sample size) as an artifact (`artifact add`, type `other`) before launch.
- Sending real campaigns or messages is an external write that needs the user's approval.

## Example
Testing a shorter sign-up form: hypothesis "removing the company field raises completion". Primary metric: sign-up completion; guardrail: 30-day activation. With a 40% baseline and a 3-point minimum detectable effect, the plan needs about 4,200 users per arm, roughly 12 days. Assignment hashes the anonymous ID, and exposures are logged. Result: completion +4.1 points (95% CI 1.9–6.3), activation unchanged, so the shorter form ships and the flag is removed.

## Handoffs
- Warehouse models for the events → `anvilos-domain-packs:data-engineering-analytics`.
- Consent and personal data → `anvilos-quality:privacy-data-governance`.
- Product outcomes and priorities → `anvilos-domain-packs:product-management`.
- Growth implementation agent → `anvilos-domain-packs:growth-engineer`.
