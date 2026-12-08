---
name: seo-topic-clusters
description: >-
  Designs content architecture around topics: pillar pages for broad subjects, cluster pages for specific questions,
  internal links that connect them in both directions, coverage gaps against the audience's needs, and pages to merge
  or retire. Uses link_extract.py on supplied pages to map current links. Use for content architecture and topical coverage.
---

# Topic Clusters

## Purpose
Organise the site's content so each subject is covered completely and clearly, with links that help readers and search engines understand how pages relate.

## When to use
- Planning a content programme or restructuring a blog or knowledge base.
- Many pages overlap or compete, or important subjects have gaps.
- Internal linking is ad hoc.
- Not for single-page briefs: use `anvilos-seo:seo-content-brief`.

## Method
1. **List the subjects** the audience needs, from keyword research, customer questions and the product's areas.
2. **Inventory existing content** against those subjects: which page covers what, and how well.
3. **Choose a pillar page per subject:** a broad overview that answers the main question and links to every cluster page.
4. **Define cluster pages:** each answers one specific question in depth and links back to the pillar and to closely related clusters.
5. **Map current links:** run `link_extract.py <page.html> --base <site URL>` on pillar and cluster pages to see existing internal links and anchors.
6. **Find gaps and overlaps:** missing questions become briefs; overlapping pages are merged with redirects.
7. **Plan links:** descriptive anchors from pillar to clusters, clusters to pillar, and between related clusters; links from relevant high-traffic pages into the cluster.
8. **Sequence the work:** fix overlaps and links first (cheap), then fill gaps in priority order.

## Decision rules
- **Clusters follow the audience's questions,** not the site's org chart.
- **Every cluster page links to its pillar,** and the pillar links to every cluster page.
- **Overlap means merging,** not writing a third page.
- **Anchors describe the destination.**
- **Breadth only where the business can be credible.**

## Checklist
- [ ] Subjects listed from audience evidence.
- [ ] Existing content mapped to subjects.
- [ ] Pillar and cluster pages defined.
- [ ] Current internal links mapped.
- [ ] Gaps turned into briefs; overlaps merged.
- [ ] Link plan with descriptive anchors.

## Anti-patterns
- **A pillar page that's just a list of links.**
- **Clusters with no link back** to the pillar.
- **"Related posts" widgets** as the only internal linking.
- **Writing new pages** while duplicates compete.
- **Covering subjects** outside the business's expertise to "build authority".

## Verification and evidence
- Map links via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind scan -- python <plugin>/scripts/link_extract.py <page.html> --base <site URL>`.
- Register the cluster map as an artifact (`artifact add`, type `other`).
- Re-run link extraction after implementation to confirm the planned links exist.

## Example
A home-insurance site has 60 blog posts, eight of them on "flood cover" with overlapping advice. Plan: a pillar "Flood insurance explained" linking to six cluster pages (what's covered, flood zones, claims, excess, renters, new builds); three overlapping posts merge into "what's covered" with redirects. `link_extract.py` showed no posts linked to each other; after the change, every cluster links to the pillar and to two related clusters, confirmed by re-running the script.

## Handoffs
- Keyword evidence → `anvilos-seo:seo-keyword-research`.
- Briefs for gap pages → `anvilos-seo:seo-content-brief`.
- Content quality of existing pages → `anvilos-seo:seo-content`.
- Content strategy agent → `anvilos-seo:seo-content-strategist`.
