---
name: seo-analytics
description: >-
  Interprets Search Console and web analytics exports the user supplies: impressions, clicks, CTR and position by
  query, page, device and country; trend breaks located in time and segment; correlation with releases or known
  updates, labelled as correlation; and the caveats of each data source. Use when analysing organic performance or a drop.
---

# SEO Analytics

## Purpose
Explain what happened to organic search performance, where and when, using the data the user has, without overstating what the data can prove.

## When to use
- Organic traffic dropped or grew and someone asks why.
- Reporting on SEO performance for a period.
- Checking whether a change (release, migration, content update) affected search.
- Not for future keyword opportunities: use `anvilos-seo:seo-keyword-research`. Not for ongoing change monitoring: use `anvilos-seo:seo-drift`.

## Method
1. **Validate the exports:** source (Search Console, analytics tool), property, date range, filters and whether rows were truncated; note that Search Console omits some anonymised queries and that analytics depends on consent and tagging.
2. **Summarise:** run `gsc_csv_summary.py export.csv --dimension query` and `--dimension page` for totals and top rows.
3. **Locate the change in time:** compare equal periods (week over week, year over year for seasonality) and find the date the trend broke.
4. **Locate it in segments:** which pages, queries, devices and countries carry the change; a site-wide drop and a one-section drop have different causes.
5. **Split the metric:** impressions (visibility), CTR (snippet appeal or SERP layout) and position (ranking) move for different reasons.
6. **Correlate carefully:** list releases, migrations, outages, tracking changes and publicly announced search updates around the break date; call these correlations unless evidence links them.
7. **Report:** what changed, where, when, likely causes ranked by evidence, the checks that would confirm each, and data limitations.

## Decision rules
- **Every number names its source, property and date range.**
- **Correlation is not cause;** say "coincides with" until a check confirms it.
- **Check tracking first:** a sudden drop in analytics but not in Search Console usually means tagging or consent changes, not lost rankings.
- **Compare like with like:** equal periods, same filters, seasonality considered.
- **Position averages hide distribution;** read them alongside impressions.

## Checklist
- [ ] Exports validated: source, range, filters, truncation.
- [ ] Totals and top rows summarised by query and page.
- [ ] Break date located with equal-period comparison.
- [ ] Change located by segment.
- [ ] Impressions, CTR and position separated.
- [ ] Events listed as correlations; confirming checks proposed.
- [ ] Limitations stated.

## Anti-patterns
- **"Google update" as the default explanation.**
- **Comparing December with January** without seasonality.
- **Ignoring tracking changes** when analytics drops.
- **Reporting average position** as if it were a rank.
- **Presenting estimates** as measured data.

## Verification and evidence
- Run via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind scan -- python <plugin>/scripts/gsc_csv_summary.py export.csv --dimension page`.
- Record the analysis as a report with sources, ranges and limitations (`artifact add`, type `other`).
- Proposed confirming checks become tasks, and their results are added when done.

## Example
"Organic clicks fell 25% this month." Search Console exports (last 3 months versus the previous 3, and the same period last year) show impressions down 30% only on `/guides/` pages from 12 March; other sections are flat. CTR and position on remaining impressions are unchanged. A release on 11 March added `noindex` to a guides template. Report: drop concentrated in guides from 12 March, coinciding with the release; confirm with `meta_audit.py` on the guides template and a fresh coverage export.

## Handoffs
- Technical confirmation → `anvilos-seo:seo-technical`.
- Ongoing monitoring → `anvilos-seo:seo-drift`.
- Landing-page behaviour → `anvilos-seo:seo-sxo`.
- Analytics agent → `anvilos-seo:seo-analytics`.
