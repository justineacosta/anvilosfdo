---
name: performance-engineering
description: >-
  Measures before it optimises: sets a budget, takes a reproducible baseline, profiles to find the real bottleneck
  (rendering, API latency, queries, payload, memory), fixes the biggest cost first and re-measures. Use when performance
  is a requirement, a budget is at risk, or users or data show something is slow.
---

# Performance Engineering

## Purpose
Make a measured part of the system fast enough for its budget, with numbers before and after that anyone can reproduce.

## When to use
- A performance requirement or budget exists (page load, API latency, throughput, memory, cost).
- A user report, monitoring data or a test shows something is slow or degrading.
- A change touches a hot path (list rendering, search, checkout, a frequently called endpoint or query).
- Not for search-specific Core Web Vitals reporting: use `anvilos-seo:seo-technical`. Not for capacity and failure planning: use `anvilos-quality:reliability-review`.

## Method
1. **Define the metric and budget:** which user-facing number (for example p95 API latency under 300 ms at 50 requests/second, LCP under 2.5 s on a mid-range phone, INP under 200 ms), on which environment and data size.
2. **Baseline reproducibly:** a script or benchmark with fixed data, warm-up, several runs and the median and p95 reported. Record the machine, build mode and versions.
3. **Profile to find the bottleneck:** CPU and flame graphs, the network waterfall, database query plans (`EXPLAIN ANALYZE`), allocation profiles, or the framework's render profiler. Find where the time actually goes.
4. **Rank fixes by expected gain ÷ risk:** typical big wins are N+1 queries, missing indexes, unbounded result sets, oversized payloads and images, render-blocking assets, repeated work without caching, and synchronous work on the request path.
5. **Change one thing at a time,** behind tests that prove behaviour is unchanged.
6. **Re-measure with the same script;** keep the change only if the gain is real and outside run-to-run noise.
7. **Guard it:** add a budget check (a benchmark threshold, a bundle-size limit or a query-count assertion) so it doesn't regress.

## Decision rules
- **No baseline, no optimisation claim.** "Faster" needs before and after numbers from the same method.
- **Fix the largest measured cost first;** micro-optimising code that takes 2% of the time is waste.
- **Percentiles over averages** for latency; averages hide the slow tail users feel.
- **Production-like data size:** a query that is fast on 100 rows can be slow on 10 million.
- **Caching needs an invalidation rule and a staleness limit** stated up front; otherwise it trades speed for wrong answers.
- **Never load-test shared or production environments** without explicit approval and a stop condition.

## Checklist
- [ ] Metric, budget, environment and data size stated.
- [ ] Baseline script committed or recorded, with run count and spread.
- [ ] Bottleneck identified from a profile or query plan, not a guess.
- [ ] Each change measured on its own; behaviour tests still pass.
- [ ] After-numbers reported with the same method.
- [ ] A regression guard added where practical.

## Anti-patterns
- **Optimising by intuition** without a profile.
- **Single-run measurements** reported as facts.
- **Benchmarking a development build** and drawing production conclusions.
- **Caching everything** with no invalidation, or hiding a slow query behind a cache instead of fixing it.
- **Trading correctness for speed** (skipping validation, weakening transactions) without a decision.

## Verification and evidence
- Record baseline and after runs via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind command -- <benchmark command>`.
- Record budget checks that run in the suite as `--kind test` evidence.
- Unmeasured hypotheses go in the report as hypotheses, not results; a missed budget is recorded with `risk add` (probability and impact 1–5, mitigation).

## Example
"The orders page takes 4 seconds." Budget: p95 API under 400 ms with 5,000 orders per account. The baseline script shows p95 3.8 s. A query log shows one query per order for its customer (N+1: 5,001 queries). Fix: join customers in the list query and add an index on `orders(account_id, created_at)`. Re-measured p95 is 180 ms over 20 runs. A test asserts the endpoint issues at most 3 queries, so the N+1 can't come back.

## Handoffs
- Query and index design → `anvilos-engineering:database-engineering`.
- Frontend rendering and bundle work → `anvilos-engineering:frontend-engineering`.
- Capacity, timeouts and degradation → `anvilos-quality:reliability-review`.
- Production metrics and dashboards → `anvilos-operations:observability-operations`.
- Performance analysis agent → `anvilos-quality:performance-engineer`.
