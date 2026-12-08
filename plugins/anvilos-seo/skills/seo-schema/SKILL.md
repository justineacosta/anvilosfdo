---
name: seo-schema
description: >-
  Audits and writes structured data: valid JSON-LD, the right schema.org types for each page, required and recommended
  properties, markup that matches visible content, and no markup for things that aren't there, using jsonld_audit.py on
  supplied files. Use when adding or reviewing structured data or rich-result eligibility.
---

# Structured Data

## Purpose
Describe page content to search engines accurately in JSON-LD so pages can qualify for rich results, without risking manual actions for misleading markup.

## When to use
- Adding structured data to templates (products, articles, organisations, events, FAQs, breadcrumbs, local businesses).
- Rich results disappeared or validation tools report errors.
- Reviewing markup produced by a plugin or CMS.
- Not for on-page content quality: use `anvilos-seo:seo-content`.

## Method
1. **Extract what exists:** run `jsonld_audit.py <page.html>` to find JSON-LD blocks and check their syntax.
2. **Pick the type per page from its content:** `Product` with `Offer` for product pages, `Article` for articles, `BreadcrumbList` for breadcrumbs, `Organization` or `LocalBusiness` for the business, `Event` for events.
3. **Fill required and recommended properties** for the search features you want, using the search engine's documentation for that feature (for example price, currency and availability for product offers).
4. **Match visible content:** every marked-up value (price, rating, availability, author, date) appears on the page and agrees with it.
5. **Connect entities** with `@id` references (organisation, website, page) instead of repeating them.
6. **Generate from data,** not hand-written per page, so markup stays in sync with content.
7. **Validate** the result with the script and, if the user can, a rich-results testing tool; eligibility is not a guarantee of display.

## Decision rules
- **No markup for content that isn't on the page** (hidden reviews, fake ratings, FAQ questions not shown).
- **Reviews and ratings only from genuine sources** and following the search engine's review rules.
- **JSON-LD over microdata** for maintainability.
- **Rich results are never guaranteed;** say "eligible", not "will show".
- **Wrong markup is worse than none.**

## Checklist
- [ ] Existing JSON-LD extracted and syntax-checked.
- [ ] Type chosen per page from its content.
- [ ] Required and recommended properties present.
- [ ] Every value matches visible content.
- [ ] Entities linked with `@id`.
- [ ] Markup generated from data and re-validated.

## Anti-patterns
- **Five-star `AggregateRating`** on pages without reviews.
- **FAQ markup** for questions not visible on the page.
- **Prices in markup** that differ from the page.
- **Copy-pasted markup** with another site's details.
- **Promising rich results** to stakeholders.

## Verification and evidence
- Run via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind scan -- python <plugin>/scripts/jsonld_audit.py <page.html>`.
- Compare marked-up values with the visible page in the saved HTML.
- Report corrected snippets and the re-run result.

## Example
A product template has `Product` markup with `"price": "19.99"` but the page shows £24.99 after a price change, and an `AggregateRating` with no reviews on the page. `jsonld_audit.py` confirms the syntax is valid, so the problems are accuracy, not syntax. Fixes: generate `offers.price` and `priceCurrency` from the product record, remove the rating until real reviews exist, and add `BreadcrumbList`. The re-run is valid and the values match the page.

## Handoffs
- Product pages → `anvilos-seo:seo-ecommerce`.
- Local business markup → `anvilos-seo:seo-local`.
- Template implementation → `anvilos-engineering:frontend-engineering`.
- Structured data agent → `anvilos-seo:seo-schema`.
