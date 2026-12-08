---
name: seo-ecommerce
description: >-
  E-commerce SEO: category and product pages that serve buyers, faceted navigation that doesn't create crawl traps,
  canonical handling of variants and parameters, out-of-stock and discontinued product handling, pagination, and
  Product and Offer structured data that matches the page. Use for online shops and marketplaces.
---

# E-commerce SEO

## Purpose
Help shoppers find the right category and product pages in search, while keeping filters, variants and stock changes from wasting crawl or creating duplicates.

## When to use
- Optimising category and product templates.
- Faceted navigation, sorting or tracking parameters create many URLs.
- Products go out of stock, are discontinued or have many variants.
- Not for checkout and payment engineering: use `anvilos-domain-packs:ecommerce-engineering`.

## Method
1. **Map page types and URL patterns:** categories, subcategories, products, variants, filter and sort parameters, search results, pagination.
2. **Decide which filter combinations deserve indexable pages:** only those matching real search demand (for example "women's running shoes" yes, "size 7 blue under $80 sorted by price" no); give those clean URLs and unique content.
3. **Control the rest:** filter and sort combinations that never need indexing are kept from being crawled at all (robots.txt rules for their parameters, or no crawlable links to them), because canonical or `noindex` still lets crawlers fetch every combination; URLs you block this way must never rely on `noindex`, which a blocked crawler can't see. Lower-volume duplicates that must stay crawlable canonicalise to the parent. Keep all of them out of sitemaps.
4. **Handle variants:** one canonical product page with variant selection, unless variants are searched for separately and have distinct content.
5. **Handle stock changes:** temporarily out-of-stock pages stay live with availability marked and alternatives linked; permanently discontinued products redirect to the closest replacement or category, or return 410 if nothing fits.
6. **Improve category pages:** a short useful intro, filters, product grid and buying guidance, not a wall of keyword text.
7. **Product pages:** unique descriptions (not only the manufacturer's), specifications, real reviews, clear price and availability.
8. **Structured data:** `Product` with `Offer` (price, currency, availability) and `BreadcrumbList`, matching the page; check with `jsonld_audit.py <page.html>`.

## Decision rules
- **Indexable facets need demand evidence;** everything else is canonicalised or noindexed.
- **Availability and price in markup match the page** at all times.
- **Discontinued ≠ out of stock:** redirect or remove the first, keep the second.
- **Parameters for tracking and sorting** never create indexable duplicates.
- **Reviews in markup come from real customers.**

## Checklist
- [ ] Page types and URL patterns mapped.
- [ ] Indexable facets chosen from demand evidence.
- [ ] Other filters and sorts canonicalised or noindexed and kept out of sitemaps.
- [ ] Variant handling decided.
- [ ] Out-of-stock and discontinued handling defined.
- [ ] Category and product content improved.
- [ ] Product markup valid and matching.

## Anti-patterns
- **Every filter combination indexable.**
- **Deleting discontinued products** into 404s that still get links and traffic.
- **Manufacturer descriptions copied** across thousands of shops.
- **"InStock" in markup** for sold-out items.
- **Keyword-stuffed text blocks** under category grids.

## Verification and evidence
- Check templates via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind scan -- python <plugin>/scripts/meta_audit.py category.html` and `jsonld_audit.py product.html`.
- Check sitemap validity with `sitemap_audit.py sitemap.xml` (`sitemap_audit.py` doesn't list URLs), and search the sitemap file for `?` or facet parameters to confirm filter URLs are excluded.

## Example
A shoe shop's category pages generate 1.2 million filter URLs. Demand evidence supports 40 combinations (gender × type × brand), which get clean URLs, short intros and sitemap entries; the other combinations' filter parameters are disallowed in robots.txt and their links are rendered without crawlable `href`s, so crawlers stop fetching them, and they are excluded from sitemaps. Discontinued shoes redirect to the same model's newer version. `jsonld_audit.py` shows product pages had `"availability": "InStock"` hard-coded; it now comes from the stock system.

## Handoffs
- Product data and checkout → `anvilos-domain-packs:ecommerce-engineering`.
- Structured data → `anvilos-seo:seo-schema`.
- Sitemaps → `anvilos-seo:seo-sitemap`.
- E-commerce SEO agent → `anvilos-seo:seo-ecommerce`.
