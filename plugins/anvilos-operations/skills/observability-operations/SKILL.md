---
name: observability-operations
description: >-
  Makes systems observable and operable: structured logs, metrics, traces, health checks, dashboards, service-level
  objectives and actionable alerts. Use when adding a service or feature that must be watched in production, when alerts are
  noisy or missing, or when diagnosing production behaviour.
---

# Observability Operations

## Purpose
Know quickly when users are affected and why, with signals that point to the cause and alerts that only fire when someone needs to act.

## When to use
- A new service, job or significant feature goes to production.
- Incidents were detected late, or alerts are noisy and ignored.
- Defining service-level objectives or operational readiness for a release.
- Not for responding to an active incident: use `anvilos-operations:incident-response`.

## Method
1. **Define what "working" means for users:** the key journeys and their indicators (availability, latency, error rate, freshness of data, job completion).
2. **Set objectives:** for example "99.9% of checkout requests succeed over 30 days" and "p95 latency under 500 ms".
3. **Instrument:**
   - **Logs:** structured (JSON), with timestamp, level, correlation or trace ID and event name; no secrets or personal data.
   - **Metrics:** request rate, errors and duration per endpoint (RED); saturation for resources; business counters (orders placed).
   - **Traces:** propagate trace context across services and queues for slow or failing requests.
4. **Health checks:** a liveness check (the process is up) and a readiness check (dependencies reachable), kept cheap.
5. **Dashboards:** one per service, led by the user-facing indicators, then dependencies.
6. **Alerts:** on symptoms (objective burn rate, error rate, latency) rather than every cause; each alert has an owner and a runbook link.
7. **Test the signals:** trigger a known failure in a safe environment and confirm the alert fires and the dashboard shows it.

## Decision rules
- **Alert on symptoms users feel;** use cause-level metrics for diagnosis on dashboards.
- **Every alert must be actionable** and link to a runbook; delete or downgrade alerts nobody acts on.
- **Correlation IDs flow end to end** (request → logs → downstream calls → jobs).
- **Never log secrets, tokens or full personal data;** log identifiers.
- **Use the project's existing observability stack** before adding a new tool.

## Checklist
- [ ] User-facing indicators and objectives defined.
- [ ] Structured logs with correlation IDs; no secrets or personal data.
- [ ] Rate, error and duration metrics for each entry point; business counters for key flows.
- [ ] Traces across service and queue boundaries where useful.
- [ ] Liveness and readiness checks.
- [ ] Dashboard per service, user-facing signals first.
- [ ] Alerts are symptom-based, owned and linked to runbooks.
- [ ] Alert firing tested.

## Anti-patterns
- **Alerting on CPU at 80%** while users can't check out.
- **Free-text logs** that can't be queried.
- **Logging full request bodies.**
- **Dashboards with 60 graphs** and no clear first signal.
- **Alerts with no owner or runbook.**

## Verification and evidence
- Record an alert test or dashboard review via `anvilos-core:delivery-orchestrator`: `evidence record` with `kind: "manual"`, `gate: "operational"`, describing what was triggered and observed.
- Run tests for health endpoints and logging behaviour: `evidence run --task <id> --kind test -- <command>`.

## Example
New checkout service. Objective: 99.9% success and p95 under 500 ms. Instrumentation: JSON logs with `traceId`, and request metrics per route plus an `orders_placed_total` counter. Readiness checks the database and payment provider reachability. Alerts: error budget burn over 2% in an hour (page) and payment-provider error rate over 5% for 10 minutes (ticket), each with a runbook. In staging, blocking the payment provider fires the ticket alert within 10 minutes, and the dashboard shows the spike.

## Handoffs
- Active incidents → `anvilos-operations:incident-response` (agent `anvilos-operations:incident-commander`).
- Platform and tooling → `anvilos-operations:cloud-devops`.
- Reliability review → `anvilos-quality:reliability-review` (agent `anvilos-operations:sre-reviewer`).
