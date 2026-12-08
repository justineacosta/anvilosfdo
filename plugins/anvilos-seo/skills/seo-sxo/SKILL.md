---
name: seo-sxo
description: >-
  Search experience optimisation: checks that what a searcher sees in results matches what they find on landing, that
  the page lets them finish their task quickly, that trust signals are present, and that the next step is clear, using
  analytics and Search Console data the user supplies. Use when organic visitors arrive but bounce or don't convert.
---

# Search Experience (SXO)

## Purpose
Turn organic visits into completed tasks by matching the landing page to what searchers expected and removing what stops them.

## When to use
- Pages get organic traffic but high exits, low engagement or few conversions.
- Click-through from search results is low for pages that rank well.
- A landing page is being redesigned and its search traffic must be protected.
- Not for ranking problems: use `anvilos-seo:seo-technical` or `anvilos-seo:seo-content`.

## Method
1. **Pick the page and its queries:** from Search Console (`gsc_csv_summary.py export.csv --dimension page`) and analytics exports the user supplies.
2. **Compare the promise and the page:** the title and description in results versus the first screen of the page; mismatches cause instant exits.
3. **Check the task path:** how many steps from landing to the goal (answer found, sign-up, purchase, contact), and what blocks it (pop-ups, slow loading, forms, unclear buttons).
4. **Check trust:** prices, policies, contact details, reviews from genuine sources, security cues and up-to-date content where the decision involves money or personal data.
5. **Check the first screen on mobile:** the main answer or action is visible without scrolling past banners.
6. **Propose changes** tied to the observed problem, with the metric each should move.
7. **Test where possible:** an A/B test or a before-and-after comparison with dates, run long enough to be meaningful.

## Decision rules
- **Search promise = page reality:** titles that oversell raise clicks and exits together.
- **Data before redesign:** use observed behaviour (exits, scroll depth, conversion by query), labelled with its source and dates.
- **Don't trade the content that ranks** for a slicker page without a plan to keep it.
- **Intrusive interstitials on landing** hurt both users and search.
- **Changes have a metric and a time frame.**

## Checklist
- [ ] Page and its queries identified from data.
- [ ] Result snippet compared with the first screen.
- [ ] Task path and blockers listed.
- [ ] Trust signals checked.
- [ ] Mobile first screen checked.
- [ ] Changes proposed with metrics; test plan set.

## Anti-patterns
- **Clickbait titles** that the page doesn't deliver.
- **Full-screen pop-ups** on arrival from search.
- **Redesigns that remove the ranking content.**
- **Judging success by bounce rate alone** for pages that answer the question instantly.
- **Fake urgency or fake reviews.**

## Verification and evidence
- Summarise page-level Search Console data via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind scan -- python <plugin>/scripts/gsc_csv_summary.py export.csv --dimension page`.
- Report analytics findings with source, segment and date range.
- Results of changes are compared over equal periods, with dates and any seasonality noted.

## Example
A "free invoice template" page has an average position of 3.1 with a 9% click-through rate, but 78% of organic visitors leave within 10 seconds (analytics export, last 28 days). The first screen shows a sign-up wall; the template is behind it. Change: show the template preview and a direct download first, with sign-up offered after download. Metric: downloads per organic session, compared over the next 28 days.

## Handoffs
- Content depth and accuracy → `anvilos-seo:seo-content`.
- Page speed → `anvilos-quality:performance-engineering`.
- Experiments → `anvilos-domain-packs:growth-marketing-engineering`.
- Analytics analysis → `anvilos-seo:seo-analytics`.
