---
name: seo-international
description: >-
  Sets up multilingual and multi-region sites so each audience gets the right page: URL structure per locale, valid
  hreflang sets with return links and x-default, canonicals that don't fight hreflang, real translations and no forced
  geo-redirects for crawlers, using hreflang_audit.py on supplied files. Use for international and multilingual SEO.
---

# International SEO

## Purpose
Show each language and region its own version of a page in search, without the versions competing with or hiding each other.

## When to use
- Launching new languages or countries, or restructuring locale URLs.
- The wrong language or country version ranks in a market.
- Hreflang errors appear in tools or audits.
- Not for single-language technical issues: use `anvilos-seo:seo-technical`.

## Method
1. **Choose the URL structure:** country domains, subdomains or subdirectories (`/de/`, `/fr-ca/`); subdirectories are simplest to run. Record the choice.
2. **Map equivalents:** for each page, its versions in every locale.
3. **Write hreflang sets:** each version lists all versions including itself, with ISO 639-1 language codes and optional ISO 3166-1 alpha-2 region codes (`en-gb`, not `en-uk`), plus `x-default` for the fallback.
4. **Validate:** run `hreflang_audit.py <page.html>` on each version for missing self-references, duplicates and obvious omissions; check that return links exist across the set.
5. **Align canonicals:** each version canonicalises to itself, never to another language.
6. **Check content:** real, reviewed translations with localised currency, units and contact details; machine output without review is a quality risk.
7. **Check redirects:** suggest a locale with a banner instead of forcing redirects by IP or browser language, so crawlers and travellers can reach every version.

## Decision rules
- **Return links or nothing:** hreflang only works when every page in the set points back.
- **Canonical to self per locale;** a cross-language canonical removes the other version from results.
- **Codes must be valid and mean what you intend:** `en-uk` is not a valid code (use `en-gb`), and `es-la` is valid but means Spanish for Laos, not Latin America; `hreflang_audit.py` flags invalid codes and a missing self-reference, but can't tell a valid code is the wrong one.
- **Same-language duplicates across regions need real differences** (prices, shipping, spelling) to be worth separate pages.
- **No forced geo-redirects** that crawlers can't get past.

## Checklist
- [ ] URL structure chosen and recorded.
- [ ] Every page's equivalents mapped.
- [ ] Hreflang sets complete, with self-reference, return links, valid codes and `x-default`.
- [ ] Canonicals self-referencing per locale.
- [ ] Translations reviewed and localised.
- [ ] No forced geo-redirects.

## Anti-patterns
- **All language versions canonicalised to English.**
- **Hreflang only on the homepage.**
- **Invalid codes** such as `en-uk`.
- **Auto-redirecting by IP** with no way to switch.
- **Unreviewed machine translation** across thousands of pages.

## Verification and evidence
- Run via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind scan -- python <plugin>/scripts/hreflang_audit.py <page.html>` for each version.
- Check canonicals with `meta_audit.py <page.html>`.
- Report each hreflang error with the page pair and the code.

## Example
A site has English, German and French product pages. `hreflang_audit.py` shows the German pages list English and French but not themselves, and the French pages use `fr-fr` while the others point to `fr`. `meta_audit.py` shows the German pages canonicalise to English. Fixes: self-references and `x-default` on every version, consistent `fr` codes, and self-canonicals per locale. Re-running both scripts reports no issues.

## Handoffs
- Crawl and index basics → `anvilos-seo:seo-technical`.
- Sitemaps with hreflang → `anvilos-seo:seo-sitemap`.
- Local business pages → `anvilos-seo:seo-local`.
- International SEO agent → `anvilos-seo:seo-international`.
