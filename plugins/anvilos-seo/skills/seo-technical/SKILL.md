---
name: seo-technical
description: >-
  Diagnoses whether search engines can crawl, render and index a site: robots rules, meta robots and noindex,
  canonicals, redirects and status codes, duplicate URLs, internal link discovery and JavaScript rendering, using
  supplied files and the plugin's local audit scripts. Use for technical SEO diagnosis, migrations and indexing problems.
---

# Technical SEO

## Purpose
Make sure the pages that should rank can be found, fetched, rendered and indexed, and the pages that shouldn't are kept out cleanly.

## When to use
- Pages are missing from search results, traffic dropped after a release, or a migration is planned.
- A new site or template needs a technical check before launch.
- Duplicate or parameterised URLs are being indexed.
- Not for page speed measurements on their own: use `anvilos-seo:seo-performance` (agent) or `anvilos-quality:performance-engineering`. Not for content quality: use `anvilos-seo:seo-content`.

## Method
1. **Collect inputs:** `robots.txt`, sitemaps, HTML of key templates (as served and, if JavaScript-rendered, as rendered), redirect maps, and any Search Console coverage export the user supplies. Never crawl without an approved, rate-limited tool.
2. **Check robots rules:** run `robots_audit.py robots.txt`; confirm important paths aren't disallowed and that disallow isn't being used to remove pages from the index (blocked pages can't show their `noindex`).
3. **Check each template's signals:** run `meta_audit.py <page.html>` for title, description, canonical, H1, `lang` and viewport; look for unintended `noindex` and canonicals pointing at the wrong URL or protocol.
4. **Check URL hygiene:** one canonical form per page (HTTPS, host, trailing slash, lowercase), parameters and facets controlled, and redirect chains reduced to a single hop with 301 or 308 for permanent moves.
5. **Check discovery:** run `link_extract.py <page.html> --base <site URL>` to see whether important pages are linked from crawlable `<a href>` links, not only from scripts or buttons.
6. **Check rendering:** compare served and rendered HTML; content, links and metadata that only appear after client-side JavaScript are a risk to flag.
7. **Prioritise:** indexability blockers first (robots, noindex, canonical errors, 5xx and 404s on important URLs), then duplication, then discovery, then hygiene.

## Decision rules
- **`noindex` removes; `Disallow` hides:** to remove a page from results, allow crawling and use `noindex` (or remove the page), not robots disallow.
- **Canonical is a hint, redirects are instructions:** use redirects for moved pages, canonicals for duplicates that must stay.
- **One hop:** chains and loops waste crawl and lose signals.
- **Every finding names the URL or template, the evidence and how to verify the fix.**
- **No guesses about rankings or traffic;** report what the files show.

## Checklist
- [ ] Robots rules checked; important paths crawlable.
- [ ] Each key template's meta robots, canonical and title checked.
- [ ] URL normalisation and redirects reviewed.
- [ ] Internal link discovery checked.
- [ ] Rendering risk assessed.
- [ ] Findings prioritised with indexability first, each with a verification step.

## Anti-patterns
- **Blocking pages in robots.txt** to de-index them.
- **Canonicals to non-200, redirected or noindexed URLs.**
- **Navigation built from buttons and scripts** with no `<a href>`.
- **Redirecting everything to the homepage** during a migration.
- **Crawling a site** without permission and limits.

## Verification and evidence
- Run the scripts on supplied files via `anvilos-core:delivery-orchestrator`, for example `evidence run --task <id> --kind scan -- python <plugin>/scripts/robots_audit.py robots.txt` and `… meta_audit.py <page.html>`.
- Record findings in the report with file, URL or template, evidence and a retest step.
- A fix is verified by re-running the same script on the changed file, or by the next Search Console export the user supplies.

## Example
After a redesign, blog traffic fell. `robots_audit.py` shows `Disallow: /blog/` added in the release. `meta_audit.py` on the blog template finds a canonical pointing at `http://` instead of `https://`. Priority 1: remove the disallow; priority 2: fix the canonical to the HTTPS URL. Verification: re-run both scripts on the fixed files, then confirm in the next Search Console export that blog URLs are indexable again.

## Handoffs
- Sitemaps → `anvilos-seo:seo-sitemap`.
- International targeting → `anvilos-seo:seo-international`.
- Structured data → `anvilos-seo:seo-schema`.
- Implementing fixes → `anvilos-engineering:frontend-engineering`.
- Technical SEO agent → `anvilos-seo:seo-technical`.
