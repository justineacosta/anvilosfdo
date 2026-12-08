---
name: seo
description: >-
  Entry point for search visibility work: identifies the SEO question (technical, content, local, international, e-commerce,
  schema, analytics, AI answer engines), checks what data and tools are actually available, routes to the right SEO
  specialist skills, and synthesises prioritised, evidence-based recommendations. Use for any SEO or search-visibility request.
---

# SEO

## Purpose
Turn a search-visibility question into the right specialist analysis and a short, prioritised plan, separating what was measured from what is estimated.

## When to use
- Any SEO request: audits, ranking drops, launches, migrations, content planning, structured data, local or international search, AI answer-engine visibility.
- Not for implementing generic frontend performance work without a search goal: use `anvilos-quality:performance-engineering`.

## Method
1. **Classify the request:** audit, diagnosis (traffic or ranking drop), launch or migration, content strategy, technical fix, structured data, local, international, e-commerce, or AI answer-engine (GEO) readiness.
2. **Establish the site and goal from evidence:** site type, audience, markets and business goal, as given by the user or the site. Don't assume the business model.
3. **Check available inputs:** local HTML, sitemaps, robots.txt or JSON-LD files; Search Console or analytics exports; and which tools exist in the session. The plugin's local scripts operate on supplied files only and never crawl:
   - `url_safety.py` (DNS preflight, no fetch);
   - `sitemap_audit.py`, `robots_audit.py`, `meta_audit.py`, `jsonld_audit.py`, `hreflang_audit.py`, `link_extract.py`;
   - `gsc_csv_summary.py` (summarises a supplied Search Console CSV).
4. **Route to specialists** (only the ones needed): technical (`seo-technical`), page-level (`seo-page`), content (`seo-content`, `seo-content-brief`, `seo-topic-clusters`, `seo-keyword-research`), structured data (`seo-schema`), local (`seo-local`), international (`seo-international`), e-commerce (`seo-ecommerce`), sitemaps (`seo-sitemap`), images (`seo-images`), backlinks (`seo-backlinks`), competitors (`seo-competitor`), analytics (`seo-analytics`), answer engines (`seo-geo`, `seo-agentic-readiness`), search experience (`seo-sxo`), programmatic pages (`seo-programmatic`), change monitoring (`seo-drift`), full audits (`seo-audit`).
5. **Synthesise:** combine findings, remove duplicates, and rank by impact × confidence ÷ effort, with risk noted.
6. **Report** data sources, dates, scope (which URLs or files), limitations, and how to verify each recommendation.

## Decision rules
- **Measured beats estimated:** label every number with its source; never invent search volumes or rankings.
- **Indexability first:** crawl blocks, noindex, canonical errors and broken sitemaps outrank content tweaks.
- **One recommendation, one verifiable outcome** (for example "canonical points to the HTTPS URL on all 120 product pages").
- **No crawling or external fetching** unless a tool with explicit authorisation and limits is available and approved.
- **Migrations need redirect maps and before/after checks** before launch.

## Checklist
- [ ] Request classified; goal and site type established from evidence.
- [ ] Available data and tools listed; limitations stated.
- [ ] Only the relevant specialist skills used.
- [ ] Findings ranked by impact, confidence, effort and risk.
- [ ] Every number has a source and date.
- [ ] Each recommendation has a verification step.

## Anti-patterns
- **Generic checklists** not tied to the site's data.
- **Invented metrics** (search volume, difficulty) presented as facts.
- **Content advice while the site isn't indexable.**
- **Crawling sites without permission.**
- **Running every SEO specialist on every request.**

## Verification and evidence
- Run local audit scripts on supplied files via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind scan -- python <plugin>/scripts/<script>.py <file>` (from the installed plugin's `scripts/` folder).
- Record the synthesis as a report and register it via `artifact add` (type `other` or `discovery-report`).
- For recommendations implemented in code, the usual test and review evidence applies.
- The audit scripts exit with code 1 whenever they report an issue, including advisory items (for example more than one H1 or no `x-default`), so record their runs as `--kind scan` evidence for review, not as a task's verification command.

## Example
"Organic traffic dropped 30% last month." Inputs: a Search Console CSV export and the site's robots.txt and sitemap files. `gsc_csv_summary.py` shows the drop is concentrated on `/blog/` pages. `robots_audit.py` finds `Disallow: /blog/` added in a recent deploy. Routing: `seo-technical` for the robots fix and `seo-drift` for monitoring. Top recommendation: remove the disallow, resubmit the sitemap, and verify blog URLs return as indexable in the next Search Console export.

## Handoffs
- Lead SEO agent → `anvilos-seo:seo-lead`; technical specialist → `anvilos-seo:seo-technical`.
- Full audit → `anvilos-seo:seo-audit`.
- Implementation in the codebase → `anvilos-engineering:frontend-engineering`.
- Page performance → `anvilos-quality:performance-engineering`.
