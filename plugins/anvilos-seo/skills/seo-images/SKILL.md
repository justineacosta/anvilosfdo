---
name: seo-images
description: >-
  Reviews images for search and users: descriptive alt text, meaningful file names, modern formats, explicit
  dimensions, responsive sizes, lazy loading below the fold, and the largest image's effect on page load. Use when
  optimising image-heavy pages, image search visibility or image-related page speed.
---

# Images

## Purpose
Make images understandable to search engines and screen readers, and light enough that they don't slow the page.

## When to use
- Image-heavy pages (products, galleries, articles) need optimising.
- Image search traffic matters to the site.
- The largest image on a page is slowing it down or causing layout shift.
- Not for overall page speed analysis: use `anvilos-quality:performance-engineering`. Not for accessibility audits beyond images: use `anvilos-quality:accessibility-audit`.

## Method
1. **Inventory images** on the supplied pages: source, rendered size, file size, format, alt text, and whether they are content or decoration.
2. **Write alt text for content images:** what the image shows in context, concise; decorative images get `alt=""`.
3. **Use meaningful file names** and keep images on crawlable URLs.
4. **Pick formats:** AVIF or WebP with a fallback where needed; SVG for icons and logos; compress to the smallest acceptable quality.
5. **Serve the right size:** `srcset` and `sizes` so phones don't download desktop images.
6. **Prevent layout shift:** `width` and `height` (or CSS aspect ratio) on every image.
7. **Load the right images first:** the main above-the-fold image loads eagerly (optionally with `fetchpriority="high"`); others use `loading="lazy"`.
8. **Report** each issue with the page, the image and the fix, and estimated savings only when measured.

## Decision rules
- **Alt text describes; it doesn't stuff keywords.**
- **Never lazy-load the main above-the-fold image.**
- **Content images go in HTML `<img>`,** not CSS backgrounds, if they should be indexed.
- **Byte savings are measured,** not guessed.
- **Image licences** are confirmed before reuse.

## Checklist
- [ ] Content images have contextual alt text; decorative ones have empty alt.
- [ ] File names meaningful; URLs crawlable.
- [ ] Modern formats and compression.
- [ ] Responsive `srcset`/`sizes`.
- [ ] Dimensions set on every image.
- [ ] Main image eager; others lazy.

## Anti-patterns
- **`alt="image"` or keyword lists.**
- **4000-pixel originals** shown at 400 pixels.
- **Lazy-loading the hero image.**
- **Images without dimensions** that push content down while loading.
- **Product images only as CSS backgrounds.**

## Verification and evidence
- Inventory images by reading or searching the saved HTML for each `<img>` and its `alt`, `src`, `srcset`, `sizes`, `width`, `height`, `loading` and `fetchpriority` attributes (`link_extract.py` reads only `<a>` links, so it can't do this); record the inventory in the report.
- Report measured file-size changes with before and after numbers from the build or a lab test, with its date.

## Example
A product page's hero is a 2.4 MB JPEG at 3000 × 3000 shown at 600 × 600, lazy-loaded, with `alt="IMG_2231"`. Fixes: AVIF with WebP fallback via `srcset` (600 and 1200 widths), eager loading with `fetchpriority="high"`, explicit dimensions, and `alt="Red leather ankle boot, side view"`. The rebuilt image is 68 KB at 600 pixels, measured in the build output.

## Handoffs
- Page speed and Core Web Vitals → `anvilos-quality:performance-engineering`.
- Accessibility beyond images → `anvilos-quality:accessibility-audit`.
- Product pages → `anvilos-seo:seo-ecommerce`.
- Performance analysis agent → `anvilos-seo:seo-performance`.
