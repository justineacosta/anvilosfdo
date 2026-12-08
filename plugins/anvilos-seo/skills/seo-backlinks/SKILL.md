---
name: seo-backlinks
description: >-
  Analyses backlink data the user supplies (Search Console links report or a link tool's export): referring domains,
  relevance, anchor text distribution, lost and broken links, risky patterns, and earned-link opportunities, without
  link buying or schemes. Use when backlink data is available and link health or opportunities are in question.
---

# Backlinks

## Purpose
Understand which sites link to this one and why, fix what's broken, spot risky patterns, and find honest ways to earn links.

## When to use
- A links export is available and the user asks about link health, losses or opportunities.
- A manual action or unnatural-link warning needs investigating.
- After a migration, to recover links pointing at old URLs.
- Not for comparing competitors' overall strategy: use `anvilos-seo:seo-competitor`.

## Method
1. **Validate the data:** source (Search Console's links report or a named tool), export date and its known coverage limits; tools see different subsets of the web.
2. **Summarise referring domains:** count, the most-linked pages, and the topical relevance of the top linking sites.
3. **Check anchors:** distribution of branded, URL, generic and exact-match anchors; a heavy share of exact-match commercial anchors suggests manipulation.
4. **Find broken and lost links:** links pointing to URLs that now 404 or redirect in chains; fix with 301 redirects to the best current page.
5. **Flag risky patterns:** sitewide footer links, paid-link networks, irrelevant foreign-language directories, sudden spikes; report them with evidence, and recommend disavow only for clear manipulative links with a manual action or strong evidence.
6. **Find earned-link opportunities:** unlinked brand mentions, resources others already cite, original data the site could publish, partners and suppliers who could link legitimately.
7. **Report** with sources, dates and the limits of the data.

## Decision rules
- **No link buying, link exchanges or private networks;** they violate search engines' spam policies.
- **Tool "authority" scores are third-party estimates;** name the tool and don't present them as search engine metrics.
- **Disavow is a last resort,** not routine cleanup.
- **Fix your own broken targets first;** it's the cheapest win.
- **Outreach emails are sent by the user,** not by the agent.

## Checklist
- [ ] Data source, date and coverage limits stated.
- [ ] Referring domains and most-linked pages summarised.
- [ ] Anchor distribution reviewed.
- [ ] Broken and lost links found, with redirect fixes.
- [ ] Risky patterns flagged with evidence.
- [ ] Earned-link opportunities listed.

## Anti-patterns
- **Buying links** or "guest posts" on link farms.
- **Disavowing hundreds of domains** because a tool scored them low.
- **Treating one tool's metric** as Google's view.
- **Ignoring 404s** that still receive links.
- **Automated outreach** sent without the user's approval.

## Verification and evidence
- Use `link_extract.py <page.html> --base <site URL>` via `anvilos-core:delivery-orchestrator` (`evidence run --task <id> --kind scan -- …`) when checking links on specific saved pages, such as a partner page that should link to the site.
- Record the analysis with source, export date and limits (`artifact add`, type `other`).
- Redirect fixes are verified by re-checking the old URLs' responses in the user's supplied data.

## Example
After a migration, a Search Console links export (dated this week) shows 140 referring domains linking to old `/resources/*.pdf` URLs that now return 404. Fix: 301 redirects from each PDF URL to its new HTML guide. Anchor review shows mostly branded anchors, so no manipulation concern. Opportunity: 12 news articles mention the company's annual survey without linking; the user can ask those publishers to add a link to the survey page.

## Handoffs
- Redirect implementation → `anvilos-seo:seo-technical`.
- Competitive context → `anvilos-seo:seo-competitor`.
- Content worth linking to → `anvilos-seo:seo-content-brief`.
- Competitor analysis agent → `anvilos-seo:seo-competitor`.
