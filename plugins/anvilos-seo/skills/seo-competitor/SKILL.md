---
name: seo-competitor
description: >-
  Compares the site with named search competitors using evidence the user supplies or that can be legitimately
  accessed: which page types and topics they cover, how their pages serve intent, structured data and site structure,
  and where the site can realistically win, without inventing traffic, rankings or link counts. Use for competitive SEO analysis.
---

# Competitor Analysis

## Purpose
Show where competitors serve searchers better and where the site can realistically compete, based on evidence rather than estimates presented as facts.

## When to use
- Planning content or features against competitors in search.
- A competitor overtook the site for important queries.
- Choosing which markets or topics to compete in.
- Not for link profiles specifically: use `anvilos-seo:seo-backlinks`.

## Method
1. **Confirm the competitors** with the user: search competitors for the target queries may differ from business competitors.
2. **Gather evidence:** saved competitor pages, sitemaps or exports the user supplies, and tool exports with names and dates. Fetching live pages needs an approved, rate-limited tool and respect for robots rules and terms.
3. **Compare coverage:** page types and topics each site covers for the target queries, and gaps on each side.
4. **Compare how pages serve intent:** format, depth, freshness, tools or data, trust signals and the first screen; use `meta_audit.py` and `jsonld_audit.py` on saved pages for metadata and structured data.
5. **Compare structure:** internal linking and hub pages, using `link_extract.py <page.html> --base <competitor URL>` on saved pages.
6. **Identify where to compete:** topics where the site has expertise, data or product advantages; where not to compete is part of the answer.
7. **Report** each comparison with its evidence, the tools and dates used, and what is unknown.

## Decision rules
- **No invented traffic, ranking or backlink numbers;** tool estimates are labelled with the tool and date.
- **Learn, don't copy:** competitors' content shows what searchers need, not text to reuse.
- **Compete where you can be better,** not everywhere they are.
- **Respect access rules:** no scraping beyond what terms and robots rules allow.
- **Small samples are stated as small.**

## Checklist
- [ ] Competitors confirmed for the target queries.
- [ ] Evidence sources and dates listed.
- [ ] Coverage compared, gaps both ways.
- [ ] Intent satisfaction compared page type by page type.
- [ ] Structure and structured data compared.
- [ ] Recommendations name where to compete and where not to.

## Anti-patterns
- **"Competitor gets 50k visits"** from a tool presented as fact.
- **Rewriting competitors' pages.**
- **Chasing every topic** a large competitor covers.
- **Scraping competitor sites** without permission.
- **Ignoring why searchers prefer them.**

## Verification and evidence
- Run scripts on saved competitor pages via `anvilos-core:delivery-orchestrator`, for example `evidence run --task <id> --kind scan -- python <plugin>/scripts/jsonld_audit.py competitor-product.html`.
- Record the comparison with sources and dates (`artifact add`, type `other`).

## Example
For "online will maker", the user names two competitors and supplies saved pages. Both competitors have a pricing comparison, state-by-state legal requirement pages, and `FAQPage` markup matching visible FAQs; the site has one generic landing page. Recommendation: build state requirement pages only for the 12 states the product supports (an honest advantage: lawyer-reviewed content), add a pricing comparison, and skip the competitors' broad "estate planning" blog, where the site has no expertise.

## Handoffs
- Link profiles → `anvilos-seo:seo-backlinks`.
- Briefs for gap pages → `anvilos-seo:seo-content-brief`.
- Topic architecture → `anvilos-seo:seo-topic-clusters`.
- Competitor analysis agent → `anvilos-seo:seo-competitor`.
