---
name: seo-local
description: >-
  Improves visibility for local searches: one useful page per real location, consistent business name, address and
  phone across the site and listings, LocalBusiness structured data, genuine reviews and accurate business-profile
  details maintained by the user. Use for businesses with physical locations or defined service areas.
---

# Local SEO

## Purpose
Help nearby customers find the right location with accurate details, and give search engines consistent signals about where and what the business is.

## When to use
- A business has physical locations or serves defined areas.
- Location pages are thin, duplicated or missing.
- Business details differ across the site and listings.
- Not for multi-country language targeting: use `anvilos-seo:seo-international`.

## Method
1. **List real locations and service areas** from the user: name, address, phone, hours and services for each.
2. **Check consistency:** search the saved pages for the business name, address and phone (`meta_audit.py` doesn't extract name, address or phone) and confirm they match exactly across location pages, the footer and contact page; list external listings the user should check.
3. **Build one page per location** with unique, useful details: address and map, hours (including holidays), parking or access, local services, staff, photos of the actual location and directions.
4. **Add structured data:** `LocalBusiness` (or a more specific subtype) with address, geo coordinates, hours and phone matching the page; check with `jsonld_audit.py <page.html>`.
5. **Link the pages:** a location finder or index page linking to every location page, and each location page linking to relevant service pages.
6. **Business profiles:** recommend the user keeps their business-profile listings accurate (categories, hours, photos); the agent never logs into those accounts.
7. **Reviews:** encourage genuine reviews through normal follow-ups, respond to them, and never gate, buy or fake reviews.

## Decision rules
- **One location, one page;** no pages for cities where the business has no presence or service.
- **Details match everywhere:** name, address and phone are identical on the site and listings.
- **No fake reviews, review gating or keyword-stuffed business names.**
- **The user manages their business-profile accounts;** recommendations only.
- **Service-area businesses don't show a home address** if the user doesn't want it public.

## Checklist
- [ ] Locations and service areas confirmed with the user.
- [ ] Name, address and phone consistent across pages.
- [ ] One unique, useful page per location.
- [ ] `LocalBusiness` markup matches each page.
- [ ] Location index and internal links in place.
- [ ] Profile and review recommendations given to the user.

## Anti-patterns
- **City pages for places with no office** and swapped city names.
- **Different phone numbers** for the same location across pages.
- **Buying reviews** or only asking happy customers.
- **Stuffing keywords** into the business name.
- **Logging into the client's business profile** without permission.

## Verification and evidence
- Run via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind scan -- python <plugin>/scripts/jsonld_audit.py locations/leeds.html`, and `meta_audit.py` on each location page.
- Record a consistency table (location × page × name, address, phone) in the report.

## Example
A dental group has four clinics, but the site has 30 "dentist in <town>" pages with the same text. Plan: keep four clinic pages with each clinic's hours, parking, team and photos, `Dentist` markup with matching address and coordinates, and a clinic finder page; redirect the 26 town pages to the nearest clinic page or the finder. `jsonld_audit.py` reports the markup syntax-valid (required properties are checked against the search engine's documentation) and the footer's phone number now matches each page.

## Handoffs
- Structured data details → `anvilos-seo:seo-schema`.
- Location page content → `anvilos-seo:seo-content`.
- International targeting → `anvilos-seo:seo-international`.
- Local SEO agent → `anvilos-seo:seo-local`.
