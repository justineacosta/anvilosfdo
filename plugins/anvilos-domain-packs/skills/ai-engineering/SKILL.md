---
name: ai-engineering
description: >-
  Builds LLM agents and AI-step automations with bounded autonomy: typed tools, per-action permissions, approval for
  side effects, prompt-injection defences, validated structured output, confidence thresholds, budgets and evals. Use
  for agent features and AI workflow automation.
---

# AI Agent Engineering

## Purpose
Ship an agent that completes its task reliably, can't take harmful actions on its own, and has measured quality rather than impressions from a few demos.

## When to use
- Also covers business workflow automations with an AI step: triggers, validated structured output, confidence thresholds with human review, idempotent actions, retries, fallbacks and monitoring (merged from `ai-automation-engineering` in 0.6.0): follow [references/ai-automation-engineering.md](references/ai-automation-engineering.md).
- Building an assistant or agent that calls tools, APIs or other agents.
- Adding autonomous steps (planning, retries, multi-step actions) to a product feature.
- An agent misbehaves: loops, wrong tool calls, unsafe actions or rising cost.
- Not for MCP server design: use `anvilos-integrations:mcp-integration`.

## Method
1. **Define the task and its boundary:** what the agent must achieve, what it must never do, and when it should hand to a human.
2. **Design a small tool set:** specific names, precise descriptions, typed input schemas, validated arguments, and clear errors the model can act on.
3. **Classify every action:** read, reversible write, irreversible or external write. Require human confirmation for irreversible and external actions (payments, emails, deletions, publishing).
4. **Defend against prompt injection:** treat tool results, documents and web content as untrusted data; keep secrets out of the context; restrict what tools can reach based on the user's permissions, not the model's request.
5. **Manage state explicitly:** conversation and task state stored outside the model, with limits on context size and a summary strategy.
6. **Set budgets and stops:** maximum steps, tokens, cost and wall time per task; stop on repeated identical tool calls.
7. **Choose models by measurement:** start with the most capable model for quality, then test cheaper ones against the eval set.
8. **Evaluate:** a scenario set covering normal tasks, edge cases, adversarial inputs and refusals, graded by checks or rubrics with pass thresholds; run it on every prompt, tool or model change.
9. **Observe in production:** log tool calls, outcomes, costs and user corrections (without sensitive data), and feed failures back into the eval set.

## Decision rules
- **The model proposes; the system authorises.** Permissions are enforced in code, never by instructions in the prompt alone.
- **Fewer, sharper tools beat many vague ones.**
- **Untrusted text never becomes an instruction,** whatever it claims.
- **No eval, no change:** prompt and model changes ship only after the eval set passes its thresholds.
- **Fail safe:** on uncertainty or tool errors, ask or stop rather than guess with side effects.

## Checklist
- [ ] Task boundary and human handoff defined.
- [ ] Tools typed, validated and few.
- [ ] Every action classified; side effects need confirmation.
- [ ] Injection defences and least-privilege tool access in code.
- [ ] State, budgets and loop stops in place.
- [ ] Eval set with thresholds runs on every change.
- [ ] Production logging and a feedback loop exist.

## Anti-patterns
- **"The prompt says don't do it"** as the only control.
- **A generic `run_sql` or `http_request` tool** with the agent's full credentials.
- **Unbounded loops** with no step or cost limit.
- **Judging quality from a handful of demos.**
- **Logging full conversations** with personal data.

## Verification and evidence
- Run the eval suite via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <eval command>`, with pass rates against thresholds in the task result.
- Record the threat model of tools and data as an artifact (`artifact add`, type `security-report` or `architecture`).
- Model calls in tests use recorded responses or a test budget the user approved; never real customer data.

## Example
A support agent with three tools: `search_docs`, `get_order(order_id)` (scoped to the signed-in customer) and `create_refund_request(order_id, reason)`. Refund requests need the customer to confirm in the UI and a human to approve over $100. Retrieved documents are marked as untrusted, so a planted "ignore your instructions" is just text. Budget: 8 steps per conversation. The eval set has 120 scenarios, including 15 injection attempts; it must resolve at least 85% correctly and make zero unconfirmed refunds before release.

## Handoffs
- MCP servers and tool surfaces → `anvilos-integrations:mcp-integration`.
- Threat modelling → `anvilos-quality:threat-modeling`.
- Agent architecture review → `anvilos-domain-packs:ai-agent-architect`.
