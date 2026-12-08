---
name: data-engineering-analytics
description: >-
  Builds data pipelines and analytics: ingestion with clear contracts, idempotent and re-runnable loads, layered
  transformations, tested data-quality checks, documented metric definitions, and dashboards that state their sources
  and freshness. Use for ETL/ELT, warehouses, analytics models, event tracking pipelines and reporting.
---

# Data Engineering and Analytics

## Purpose
Turn raw data into trustworthy tables and metrics: reproducible, tested, documented, and fresh enough for the decisions they support.

## When to use
- Building or changing ingestion, transformations or warehouse models.
- Defining business metrics or building dashboards.
- Numbers disagree between reports, or data arrives late or duplicated.
- Not for application database design: use `anvilos-engineering:database-engineering`. Not for event contracts between services: use `anvilos-engineering:data-contract-engineering`.

## Method
1. **Start from the question:** which decision the data supports, the metric that answers it, and the freshness it needs.
2. **Agree source contracts:** schema, keys, update pattern (append, upsert, snapshot), delivery timing and the owner of each source.
3. **Ingest idempotently:** loads keyed by natural or surrogate keys and a watermark, so re-running a day produces the same result; land raw data unchanged first.
4. **Transform in layers:** raw → cleaned (types, deduplication, standard names) → modelled (facts and dimensions, or wide tables) → metrics, each in version-controlled SQL or code.
5. **Test the data:** not-null and unique keys, accepted values, referential integrity, row-count and freshness checks, and reconciliations against the source system's totals.
6. **Define metrics once:** each metric with a written definition, grain, filters and owner, used by every dashboard.
7. **Handle late and changed data:** reprocessing windows, slowly changing dimensions where history matters, and backfills that are safe to repeat.
8. **Document and monitor:** lineage, freshness alerts and failed-check alerts with an owner.

## Decision rules
- **Re-runnable or it isn't done:** every load can be repeated without duplicates.
- **A metric has one definition;** dashboards that compute it differently are bugs.
- **Data-quality checks fail loudly** and stop downstream models when critical.
- **Personal data is minimised** in analytics; use pseudonymous IDs and aggregate where possible.
- **Production data never goes into test fixtures** without anonymisation.

## Checklist
- [ ] Question, metric and freshness agreed.
- [ ] Source contracts documented.
- [ ] Loads idempotent and re-runnable.
- [ ] Layered, version-controlled transformations.
- [ ] Key, value, integrity, freshness and reconciliation tests.
- [ ] Metric definitions written once and reused.
- [ ] Lineage, freshness and failure alerts in place.

## Anti-patterns
- **Copy-pasted SQL** defining the same metric differently in each dashboard.
- **Append-only loads** that double-count on retry.
- **Transforming in the BI tool** where nothing is tested.
- **No reconciliation** with the source system.
- **"Real-time" requirements** nobody needs.

## Verification and evidence
- Run transformation tests and data checks via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>` (for example `dbt test`).
- Record a re-run of the same load as `--kind command` evidence showing identical row counts.
- Register metric definitions as an artifact (`artifact add`, type `other`).

## Example
"Monthly revenue differs between the finance report and the dashboard." Investigation: the dashboard sums order totals including refunded orders; finance subtracts refunds and excludes tax. A single `revenue_net` metric is defined (paid orders minus refunds, excluding tax, by payment date), modelled once, and used by both. A reconciliation test compares the monthly total with the payment provider's settlement report within 0.5%. The daily load is keyed by order ID and payment date, so re-running a day produces the same totals.

## Handoffs
- Data contracts between services → `anvilos-engineering:data-contract-engineering`.
- Event tracking plans → `anvilos-domain-packs:growth-marketing-engineering`.
- Personal data in analytics → `anvilos-quality:privacy-data-governance`.
- Data pipeline implementation agent → `anvilos-domain-packs:data-engineer`.
