---
name: seo-keyword-research
description: >-
  Organises keyword opportunities from real data: queries from Search Console, the user's keyword tools, site search,
  support and sales language, grouped by intent and topic and prioritised by business relevance and evidence quality,
  with every number sourced and dated. Use for keyword research, content prioritisation and mapping queries to pages.
---

# Keyword Research

## Purpose
Find the searches the site's audience actually makes that the business can serve, and map them to pages, using evidence instead of guesses.

## When to use
- Planning content, a new section or a site restructure.
- Deciding which page should target which queries (avoiding cannibalisation).
- Explaining which opportunities matter most.
- Not for writing a single page's brief: use `anvilos-seo:seo-content-brief`. Not for analysing traffic trends: use `anvilos-seo:seo-analytics`.

## Method
1. **Gather sources:** Search Console query exports, exports from keyword tools the user has, site-search logs, and the words customers use in support tickets and sales calls. Record each source and date.
2. **Summarise what the site already gets:** run `gsc_csv_summary.py export.csv --dimension query` for impressions, clicks and positions by query.
3. **Expand carefully:** related terms from the supplied tools and customer language; never make up volumes or difficulty.
4. **Classify intent** for each query: informational, commercial investigation, transactional or navigational.
5. **Group into topics:** queries that one page can satisfy together go in one group.
6. **Score each group:** business relevance (can we serve this and does it matter), evidence of demand (with its source), current position, and effort.
7. **Map groups to pages:** existing page to improve, new page to create, or none; flag groups where several pages compete.
8. **Report** the prioritised list with sources, dates and limitations.

## Decision rules
- **No invented numbers.** If no tool data exists, rank by relevance and qualitative evidence and say so.
- **Search volumes from tools are estimates;** label them as such, with the tool and date.
- **One group, one page;** several pages for one intent compete with each other.
- **Relevance beats volume:** a small query that buyers use beats a large one nobody converts on.
- **Branded and navigational queries** are reported separately.

## Checklist
- [ ] Every source listed with its date.
- [ ] Current query performance summarised.
- [ ] Intent classified per query.
- [ ] Queries grouped by topic.
- [ ] Groups scored with stated criteria.
- [ ] Groups mapped to pages; cannibalisation flagged.

## Anti-patterns
- **Making up search volumes** "roughly".
- **Chasing high-volume terms** the business can't serve.
- **One page per keyword variant.**
- **Ignoring Search Console** queries the site already ranks for.
- **Presenting tool estimates as facts.**

## Verification and evidence
- Run via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind scan -- python <plugin>/scripts/gsc_csv_summary.py export.csv --dimension query`.
- Register the keyword map as an artifact (`artifact add`, type `other`), with sources and dates.

## Example
A bookkeeping SaaS supplies a 90-day Search Console export and a keyword-tool export dated this month. `gsc_csv_summary.py` shows "bookkeeping for freelancers" at an average position of 14 with 3,100 impressions, and a page-dimension export shows those impressions split between two blog posts. Support tickets repeatedly say "invoice reminders". Groups: "freelancer bookkeeping" (merge the two posts into one guide), "invoice reminder automation" (new feature page; tool estimate 880 per month, labelled as an estimate), and "VAT return deadlines" (low relevance to the product, skipped).

## Handoffs
- Topic architecture → `anvilos-seo:seo-topic-clusters`.
- Page briefs → `anvilos-seo:seo-content-brief`.
- Traffic analysis → `anvilos-seo:seo-analytics`.
- Content strategy agent → `anvilos-seo:seo-content-strategist`.
