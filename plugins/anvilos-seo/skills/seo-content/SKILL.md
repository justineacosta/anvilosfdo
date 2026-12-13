---
name: seo-content
description: >-
  Reviews content for search intent, accuracy, originality and expertise, and writes briefs a writer can work from
  (query, reader, angle, outline, sources, internal links). Use for content quality reviews and content briefs.
---

# Content Quality

## Purpose
Make content genuinely helpful for the people searching, which is what search engines try to reward, and fix what makes it thin, wrong or hard to use.

## When to use
- Also covers writing a content brief a writer can work from: target query and intent, reader, angle, outline, questions, sources, internal links and success measure (merged from `seo-content-brief` in 0.6.0): follow [references/seo-content-brief.md](references/seo-content-brief.md).
- Existing pages lose traffic, don't rank, or read as generic.
- A content audit needs quality judgements page by page.
- New content needs a quality check before publishing.
- Not for content architecture: use `anvilos-seo:seo-topic-clusters`. Not for metadata and technical signals alone: use `anvilos-seo:seo-page`.

## Method
1. **State the page's job:** the query or task it serves and who the reader is.
2. **Check intent satisfaction:** the main answer appears early; the format suits the intent (steps for how-to, comparison for "best", specifics for product pages).
3. **Check accuracy and freshness:** facts, prices, dates, screenshots and claims are correct and current; sources cited where claims need them.
4. **Check experience and expertise:** first-hand detail, named author with relevant background where it matters (health, money, safety), and clear ownership of the site.
5. **Check originality:** what this page adds beyond what already ranks (data, examples, tools, opinions backed by experience); flag near-duplicates within the site.
6. **Check structure:** descriptive headings, short paragraphs, lists and tables where they help, and a clear next step.
7. **Write specific edits:** quote the passage, propose the replacement or addition, and say why.
8. **Classify each page:** keep, improve, merge (with a redirect), or remove.

## Decision rules
- **Helpful to the reader first;** writing for an algorithm produces content nobody wants.
- **Merge thin pages that compete for the same intent** into one strong page with redirects.
- **No fabricated expertise:** don't invent authors, credentials, reviews or experience.
- **AI-assisted drafts are reviewed and fact-checked** by someone who knows the subject before publishing.
- **Word count is not a quality measure.**

## Checklist
- [ ] Each page's job and reader stated.
- [ ] Intent satisfied early, in the right format.
- [ ] Facts and dates checked; sources cited where needed.
- [ ] Experience and authorship appropriate to the topic.
- [ ] Originality and in-site duplication assessed.
- [ ] Specific edits written; each page classified.

## Anti-patterns
- **"Add 500 more words"** as advice.
- **Rewriting competitors' pages** with no new value.
- **Fake author bios** or invented testimonials.
- **Dozens of near-identical pages** targeting keyword variants.
- **Publishing unreviewed AI text** at scale.

## Verification and evidence
- Use `meta_audit.py <page.html>` via `anvilos-core:delivery-orchestrator` (`evidence run --task <id> --kind scan -- …`) for the metadata side of each page.
- Record the review as a report: page, job, findings, quoted passages and edits.
- Outcomes are checked in later analytics or Search Console exports the user supplies, with dates.

## Example
A "how to repot a fiddle-leaf fig" article opens with 300 words on the plant's history, has no photos of the steps, and recommends a soil mix the site's own product page contradicts. Edits: move a five-step summary to the top, add the author's own step photos, correct the soil mix to match the product guidance with a source, and merge a near-duplicate "fiddle-leaf fig repotting tips" post into it with a redirect.

## Handoffs
- Metadata and on-page signals → `anvilos-seo:seo-page`.
- Search experience and conversion → `anvilos-seo:seo-page`.
- Content quality agent → `anvilos-seo:seo-content`.
