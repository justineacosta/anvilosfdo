---
name: ai-automation-engineering
description: >-
  Builds business workflow automations that include an AI step: explicit triggers, structured and validated model
  output, confidence thresholds with human review, idempotent actions, retries, fallbacks and monitoring. Use for
  automations such as classification, extraction, routing or drafting inside a defined workflow.
---

# AI Automation Engineering

## Purpose
Automate a defined business process with an AI step that is accurate enough, checked where it matters, and safe when the model is wrong or unavailable.

## When to use
- A workflow has a step a model can do: classify tickets, extract fields from documents, draft replies, route requests, summarise.
- The steps are known in advance (unlike an open-ended agent).
- An existing automation produces wrong or inconsistent results.
- Not for open-ended, tool-using agents: use `anvilos-domain-packs:ai-agent-engineering`.

## Method
1. **Map the workflow:** trigger, inputs, the AI step, downstream actions, who is affected by a wrong result, and today's manual baseline (time and error rate).
2. **Constrain the output:** a JSON schema or a fixed label set, validated in code; invalid output is retried once and then sent for review.
3. **Ground the step:** give the model the reference data it needs (policies, product lists) instead of relying on its memory.
4. **Route by confidence and impact:** high-confidence, low-impact results proceed automatically; low-confidence or high-impact ones go to a human review queue. Model-reported confidence is not a probability: calibrate the threshold on the labelled set (choose the value where automatic results meet the target accuracy) and re-check it after any prompt or model change.
5. **Make actions idempotent:** a workflow run ID and an idempotency key on every side effect, so retries don't duplicate emails, tickets or payments.
6. **Plan for failure:** timeouts, retries with backoff, a fallback (rules, a different model or manual handling) when the model provider is down.
7. **Measure:** a labelled test set from real (anonymised) cases, accuracy per class against a threshold, and production monitoring of review rate, corrections and cost.
8. **Roll out gradually:** shadow mode (AI suggests, humans decide) before automatic actions.

## Decision rules
- **Structured output or nothing:** free text never drives an action directly.
- **Humans review where errors are costly** (money, legal, access, customer-facing messages).
- **The automation must beat the manual baseline** on the labelled set before it acts on its own.
- **Personal data sent to a model provider** needs the user's decision and a privacy review.
- **Prompt and model changes are code changes:** versioned and re-evaluated.

## Checklist
- [ ] Workflow, impact of errors and manual baseline documented.
- [ ] Output schema validated in code.
- [ ] Confidence and impact routing with a review queue.
- [ ] Side effects idempotent.
- [ ] Timeouts, retries and a fallback path.
- [ ] Labelled test set with per-class thresholds.
- [ ] Shadow mode before automatic actions; production monitoring.

## Anti-patterns
- **Parsing free text with regular expressions** to decide actions.
- **No review queue** for low-confidence results.
- **Retries that send the same email twice.**
- **Evaluating on made-up examples** instead of real cases.
- **Silent failure** when the provider is down.

## Verification and evidence
- Run the labelled evaluation via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <eval command>`, reporting accuracy per class against thresholds.
- Test idempotency and fallback paths with recorded model responses: `evidence run --task <id> --kind test -- <command>`.
- Shadow-mode results are reported with dates and sample size.

## Example
Invoice intake: emails with PDF invoices trigger extraction of supplier, amount, due date and PO number into a schema. Results with all fields valid and confidence above 0.9, for amounts under $5,000, go straight into the payables queue; others go to an accounts clerk. Each invoice gets a run ID so a retry can't create a duplicate payable. On 400 labelled invoices, field accuracy is 97%, against 94% for manual entry. After two weeks in shadow mode, automatic routing is switched on.

## Handoffs
- Open-ended agents → `anvilos-domain-packs:ai-agent-engineering`.
- Personal data and providers → `anvilos-quality:privacy-data-governance`.
- Integrations and webhooks → `anvilos-integrations:integration-engineering`.
- AI architecture review → `anvilos-domain-packs:ai-agent-architect`.
