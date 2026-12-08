---
name: seo-programmatic
description: >-
  Plans template-generated page sets (locations, integrations, comparisons, product combinations) that each give real,
  unique value: a data source with enough distinct information per page, quality thresholds that keep thin pages out of
  the index, controlled rollout and monitoring. Use for programmatic SEO; refuses doorway-page schemes.
---

# Programmatic SEO

## Purpose
Create many useful pages from structured data without producing thin or near-duplicate pages that waste crawl budget and risk spam penalties.

## When to use
- The business has structured data that answers many specific searches (for example "<tool> integration with <tool>", "<service> in <city>" only where the business actually serves that place, with real local details).
- An existing programmatic page set performs poorly or isn't indexed.
- Not for pages that only swap a keyword into the same text: that's a doorway scheme, and this skill doesn't build it.

## Method
1. **Start from the data:** what distinct, useful information exists for each page (prices, availability, specifications, reviews, local details, setup steps). No data, no page.
2. **Check demand evidence** for the pattern from supplied keyword or Search Console data, with sources.
3. **Design the template** so most of each page's content comes from its own data, with the shared text kept short and genuinely general.
4. **Set a quality threshold:** the minimum number of distinct data values useful to the reader that a page needs to be published and indexable (for example at least four documented actions and a price for that pair, not generated text); pages below it are not created or are `noindex`.
5. **Plan URLs, internal links and sitemaps:** clean URLs, hub pages that link to the set, and sitemaps listing only pages above the threshold.
6. **Roll out in stages:** before each stage a person reviews a sample of pages for usefulness; publish a sample (for example 50 pages), check indexing and engagement over several weeks, then expand.
7. **Monitor:** index coverage, impressions per page and duplicate warnings; prune pages that stay empty or unused.

## Decision rules
- **Each page must be worth visiting on its own.** If a person wouldn't find it useful, it shouldn't exist.
- **Near-duplicates are not indexed:** consolidate or `noindex` pages whose content is mostly shared.
- **No fabricated data** to fill templates (fake reviews, made-up local details, generated "facts").
- **Staged rollout, not 100,000 pages at once.**
- **The quality threshold is enforced in code,** not by intention.

## Checklist
- [ ] Per-page data source identified and sufficient.
- [ ] Demand evidence sourced.
- [ ] Template dominated by unique data.
- [ ] Quality threshold defined and enforced.
- [ ] URLs, hubs, links and sitemaps planned.
- [ ] Staged rollout and monitoring plan.

## Anti-patterns
- **City-name swaps** on identical text.
- **Thousands of empty comparison pages.**
- **Generated filler** to pass a word count.
- **Publishing everything at once** and hoping it indexes.
- **Never pruning** pages that get no impressions.

## Verification and evidence
- Check a sample of generated pages with `meta_audit.py <page.html>` and `jsonld_audit.py <page.html>` via `anvilos-core:delivery-orchestrator` (`evidence run --task <id> --kind scan -- …`).
- Check the generated sitemap with `sitemap_audit.py sitemap.xml`.
- Test the quality threshold in code: a fixture page below it is not published or is `noindex`.

## Example
An integrations marketplace has 300 apps and real setup data for 140 pairs. Plan: pages only for those 140 pairs, each with the specific triggers and actions, setup steps, limits and a screenshot from the integration's data; pairs without data get no page. The first 30 pages publish, are checked for indexing over six weeks, then the rest follow. A test confirms a pair with fewer than four documented actions is `noindex`.

## Handoffs
- Template and generator implementation → `anvilos-engineering:frontend-engineering`.
- Sitemaps → `anvilos-seo:seo-sitemap`.
- Structured data → `anvilos-seo:seo-schema`.
- Monitoring changes → `anvilos-seo:seo-drift`.
