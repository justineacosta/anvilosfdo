---
name: seo-page
description: >-
  Audits one page end to end (intent, title, meta, headings, depth, links, canonical, structured data, page experience)
  and its search experience from result to finished task. Use for single-page SEO and SXO reviews.
---

# Page SEO

## Purpose
Make one page the best result for the query it targets: clear to search engines, useful to readers, and well connected to the rest of the site.

## When to use
- Also covers search experience optimisation: results-to-landing match, task completion, trust signals and the next step (merged from `seo-sxo` in 0.6.0): follow [references/seo-sxo.md](references/seo-sxo.md).
- A specific page or template underperforms or is being launched.
- A stakeholder asks "how do we rank this page for X?".
- Not for site-wide audits: use `anvilos-seo:seo-audit`. Not for content strategy across many pages: use `anvilos-seo:seo-topic-clusters`.

## Method
1. **Name the target:** the main query and intent (informational, commercial, transactional, navigational), from supplied keyword or Search Console data; label assumptions.
2. **Check what searchers expect:** the type of page that serves this intent (guide, comparison, product, tool), described from evidence the user supplies or that the session can legitimately access.
3. **Check signals:** run `meta_audit.py <page.html>` for title, description, canonical, H1, language and viewport; confirm the page is indexable and self-canonical.
4. **Check the content:** answers the main question early, covers the subtopics a searcher needs, accurate and current, with author and date where they matter.
5. **Check links:** run `link_extract.py <page.html> --base <site URL>` for outgoing links and anchors; identify which relevant pages should link to this one, with descriptive anchors.
6. **Check structured data:** run `jsonld_audit.py <page.html>` and match it to the page type.
7. **Write concrete edits:** a proposed title and description, heading changes, content additions and internal links, each with its reason.

## Decision rules
- **Intent first:** a perfect title on the wrong page type won't rank.
- **One primary target per page;** split pages that try to serve unrelated intents.
- **Titles are written for people:** specific, accurate, roughly 50–60 characters so they aren't cut off.
- **Internal links with descriptive anchors** beat "click here".
- **Recommendations are edits, not principles.**

## Checklist
- [ ] Target query and intent stated with evidence.
- [ ] Page type matches the intent.
- [ ] Title, description, canonical, H1 and indexability checked.
- [ ] Content gaps and accuracy reviewed.
- [ ] Incoming and outgoing internal links reviewed.
- [ ] Structured data checked.
- [ ] Concrete edits written.

## Anti-patterns
- **Keyword stuffing** titles and headings.
- **Generic advice** ("add more content") without specifics.
- **Orphan pages** with no internal links in.
- **Changing a ranking page's URL** without a redirect.
- **Optimising for a query the user has no evidence for.**

## Verification and evidence
- Run the scripts on the saved page via `anvilos-core:delivery-orchestrator`, for example `evidence run --task <id> --kind scan -- python <plugin>/scripts/meta_audit.py <page.html>`.
- Re-run after edits; outcome changes are checked in later Search Console exports, with dates.

## Example
A "pricing" page targets "project management software pricing". `meta_audit.py` shows the title "Pricing" and no description; the page lists plans but no comparison or FAQ that searchers expect. `link_extract.py` shows no links to the features pages, and only the footer links in. Edits: title "Project management pricing: plans from $8/user | Acme", a description naming the free plan, a plan-comparison table, a short FAQ, and links from the three features pages with the anchor "see pricing".

## Handoffs
- Technical issues found → `anvilos-seo:seo-technical`.
- Content depth and accuracy → `anvilos-seo:seo-content`.
- Structured data → `anvilos-seo:seo-schema`.
- Site-wide audit → `anvilos-seo:seo-audit`.
