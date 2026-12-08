---
name: seo-drift
description: >-
  Monitors SEO signals against a recorded baseline: saved robots.txt, sitemaps and key templates' titles, canonicals,
  meta robots, hreflang and structured data, plus Search Console summaries, so releases that silently break SEO are
  caught by comparing script outputs over time. Use for periodic checks, release checks and post-migration monitoring.
---

# SEO Drift

## Purpose
Catch unintended SEO changes (a stray `noindex`, a lost canonical, a broken sitemap) soon after they happen, by comparing the current state with a known-good baseline.

## When to use
- After releases, migrations or CMS changes.
- As a periodic check on important templates.
- When a traffic change needs a "what changed?" answer.
- Not for a first full audit: use `anvilos-seo:seo-audit`.

## Method
1. **Define the baseline set:** robots.txt, sitemap index, and saved HTML of each key template (homepage, category, product, article), plus a Search Console summary for a reference period.
2. **Record the baseline:** run the scripts on each file and save their JSON output with the date: `robots_audit.py`, `sitemap_audit.py`, `meta_audit.py`, `hreflang_audit.py`, `jsonld_audit.py` and `gsc_csv_summary.py export.csv --dimension page`.
3. **Collect the current state** the same way after each release or on a schedule (files supplied by the user or saved by the build).
4. **Compare outputs:** title, canonical, meta robots, H1, hreflang sets, structured-data types and validity, robots rules and sitemap counts; flag every difference.
5. **Classify differences:** expected (part of the release), unexpected but harmless, or harmful (indexability, canonical, structured-data validity).
6. **Report harmful drift immediately** with the file, the before and after values and the likely release.
7. **Update the baseline** only after intended changes are confirmed.

## Decision rules
- **Indexability drift is urgent:** a new `noindex`, a new disallow or a canonical change on a key template is reported the same day.
- **The baseline changes only on purpose,** with a note of why.
- **Same inputs, same scripts:** compare like with like.
- **No live crawling:** files come from the user, the build or an approved tool.
- **Traffic changes are checked against drift,** not the other way round.

## Checklist
- [ ] Baseline set defined and recorded with dates.
- [ ] Current state collected with the same scripts.
- [ ] Differences listed and classified.
- [ ] Harmful drift reported with before and after values.
- [ ] Baseline updated only for confirmed intended changes.

## Anti-patterns
- **No baseline,** so nobody knows what "normal" was.
- **Overwriting the baseline automatically** on every run.
- **Checking only the homepage.**
- **Waiting for traffic to drop** to notice a `noindex`.
- **Comparing outputs from different script versions** without noting it.

## Verification and evidence
- Run each script via `anvilos-core:delivery-orchestrator`, for example `evidence run --task <id> --kind scan -- python <plugin>/scripts/meta_audit.py templates/product.html`, for both baseline and current files.
- Keep the dated JSON outputs as artifacts (`artifact add`, type `other`) so comparisons can be repeated.

## Example
Baseline from 1 June includes the product template's `meta_audit.py` output: canonical to itself, no `noindex`. After the 14 June release, the saved product template shows `<meta name="robots" content="noindex">` from a staging setting that leaked into production config. Drift report the same day: harmful, product template, before "index", after "noindex", likely the 14 June release. The fix ships and a re-run matches the baseline.

## Handoffs
- Diagnosing the cause → `anvilos-seo:seo-technical`.
- Traffic impact → `anvilos-seo:seo-analytics`.
- Release process → `anvilos-operations:release-management`.
- Lead SEO agent → `anvilos-seo:seo-lead`.
