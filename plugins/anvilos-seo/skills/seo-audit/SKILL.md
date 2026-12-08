---
name: seo-audit
description: >-
  Runs a scoped, site-wide SEO audit: agrees scope and inputs, runs the local scripts on supplied files, brings in the
  specialist checks that apply, and delivers findings with evidence, severity, confidence and a validation method,
  prioritised into a plan. Follows the audit output contract in references/audit-output.md. Use for site-wide audits.
---

# SEO Audit

## Purpose
Give the site owner a complete, honest picture of what helps or hurts their search visibility, and a short, ordered plan of what to fix first.

## When to use
- A site-wide review is requested: new client, relaunch, annual check or before a migration.
- Several symptoms (traffic loss, indexing gaps, weak content) need a combined view.
- Not for one page: use `anvilos-seo:seo-page`. Not for routine change monitoring: use `anvilos-seo:seo-drift`.

## Method
1. **Agree scope:** which domains, sections and markets; the business goal; and the inputs available (robots.txt, sitemaps, saved HTML of key templates, Search Console and analytics exports, link exports). Note what's missing.
2. **Run the local checks** on supplied files: `robots_audit.py`, `sitemap_audit.py`, `meta_audit.py` and `jsonld_audit.py` per template, `hreflang_audit.py` for multilingual sites, `link_extract.py <page.html> --base <site URL>` for internal links, and `gsc_csv_summary.py export.csv --dimension page` for performance.
3. **Apply the relevant specialist checks** only: technical (`anvilos-seo:seo-technical`), content (`anvilos-seo:seo-content`), structured data (`anvilos-seo:seo-schema`), international, local, e-commerce, images, performance, as the site needs.
4. **Write findings to the output contract** in [references/audit-output.md](references/audit-output.md): URL or file, observation, evidence source and date, severity, confidence, affected templates, impact, recommendation, effort and validation method.
5. **Label each finding's basis:** measured data, direct observation, or hypothesis.
6. **Prioritise:** indexability blockers, then issues affecting many templates, then high-value pages, then hygiene; rank within each by impact × confidence ÷ effort.
7. **Deliver:** a one-page summary, the top 10 actions with owners, the full findings table, and what wasn't checked.

## Decision rules
- **Template-level findings beat page-level lists:** one fix to a template can fix thousands of pages.
- **Indexability first;** content advice on a non-indexable site is wasted.
- **Every finding has a validation method** so the fix can be proven.
- **Third-party scores are not ranking signals;** never guarantee rankings, indexing, rich results or AI citations.
- **No crawling without an approved, rate-limited tool;** state the sample when working from saved pages.

## Checklist
- [ ] Scope, goal and available inputs agreed; gaps noted.
- [ ] Local scripts run on every supplied file type.
- [ ] Only relevant specialist checks applied.
- [ ] Findings follow the output contract.
- [ ] Each finding labelled measured, observed or hypothesis.
- [ ] Prioritised plan with owners and validation methods.
- [ ] Unchecked areas listed.

## Anti-patterns
- **300-row spreadsheets** with no priorities.
- **Generic checklists** not tied to the site's evidence.
- **Tool health scores** as the headline result.
- **Promising ranking gains** from fixes.
- **Auditing sections nobody asked about** while the main problem goes unaddressed.

## Verification and evidence
- Run each script via `anvilos-core:delivery-orchestrator`, for example `evidence run --task <id> --kind scan -- python <plugin>/scripts/sitemap_audit.py sitemap.xml`.
- Register the audit report as an artifact (`artifact add`, type `discovery-report`).
- Fixes are verified with each finding's validation method, by re-running the same script on the changed files.

## Example
A 4,000-page B2B site before a redesign. Inputs: robots.txt, sitemap index, saved HTML for six templates, and a 16-month Search Console export. Top findings: the resources template is `noindex` (observed, high severity, 900 pages); sitemaps list 1,100 redirected URLs (observed); product pages have no structured data (observed, medium); 40% of impressions go to ten outdated guides (measured, from the export dated this week). The plan puts the `noindex` fix first, the sitemap cleanup second, guide refreshes third, with a validation method for each.

## Handoffs
- Coordination of specialist work → `anvilos-seo:seo-lead`.
- Technical findings → `anvilos-seo:seo-technical`.
- Content findings → `anvilos-seo:seo-content`.
- Implementing fixes → `anvilos-engineering:frontend-engineering`.
