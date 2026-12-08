---
name: seo-content-brief
description: >-
  Writes a content brief a writer can work from: the target query and intent, the reader and their task, the angle
  that makes the piece worth reading, an outline, questions to answer, sources, internal links, and how success will
  be measured. Use before writing or commissioning a new page or a major rewrite.
---

# Content Brief

## Purpose
Give a writer everything they need to produce a page that serves its searchers better than what exists, without guessing what the business wants.

## When to use
- A new article, guide, landing page or major rewrite is planned.
- Freelancers or another team will write the content.
- Not for choosing which topics to cover: use `anvilos-seo:seo-topic-clusters` or `anvilos-seo:seo-keyword-research`.

## Method
1. **Target and intent:** the primary query, close variants and the intent, from supplied keyword or Search Console data with source and date.
2. **Reader and task:** who searches this, what they're trying to do, and what they know already.
3. **What ranks and why:** the formats and subtopics the current results cover, from evidence the user supplies or that the session can legitimately access; no invented competitor data.
4. **Angle:** what this page will add (first-hand experience, original data, a tool, a clearer explanation).
5. **Outline:** the H1, H2s and the key points under each, with the main answer near the top.
6. **Questions to answer:** the specific questions readers ask, from support tickets, sales calls, forums or "people also ask" data the user provides.
7. **Sources and experts:** what to cite and who to interview.
8. **Links and next step:** pages this one should link to and be linked from, and the action the reader should take next.
9. **Success measure:** the metric and time frame (for example impressions and clicks for the target query after 90 days).

## Decision rules
- **Every claim about demand or competition has a source;** unknowns are marked as assumptions.
- **The angle must be real;** "comprehensive guide" is not an angle.
- **One brief, one primary intent.**
- **Briefs specify facts to verify,** not just topics to mention.
- **No keyword quotas** ("use X five times").

## Checklist
- [ ] Target query, variants and intent with sources.
- [ ] Reader and task described.
- [ ] Current results summarised from real evidence.
- [ ] A specific angle.
- [ ] Outline with the answer early.
- [ ] Questions, sources, links and next step listed.
- [ ] Success metric and time frame set.

## Anti-patterns
- **A keyword list** pretending to be a brief.
- **Invented search volumes** or difficulty scores.
- **Copying the top result's outline** with nothing new.
- **Keyword density targets.**
- **No success measure,** so nobody knows if it worked.

## Verification and evidence
- Summarise supplied Search Console data with `gsc_csv_summary.py export.csv --dimension query` via `anvilos-core:delivery-orchestrator` (`evidence run --task <id> --kind scan -- …`) when demand evidence is needed.
- Register the brief as an artifact (`artifact add`, type `other`).
- Success is checked against the stated metric at the stated time, with the export's dates.

## Example
Brief for "how to invoice as a freelancer": reader is a first-year freelancer who needs to send a compliant invoice today. Search Console shows 1,900 impressions in 90 days for related queries (export dated last week). Angle: a filled-in example invoice for three countries plus a downloadable template. Outline starts with the seven required fields. Questions come from 40 support tickets. Links: from the pricing page and the template library. Success: top-10 average position and 200 clicks per month within 120 days.

## Handoffs
- Topic selection → `anvilos-seo:seo-topic-clusters`.
- Keyword evidence → `anvilos-seo:seo-keyword-research`.
- Reviewing the finished draft → `anvilos-seo:seo-content`.
- Content strategy agent → `anvilos-seo:seo-content-strategist`.
