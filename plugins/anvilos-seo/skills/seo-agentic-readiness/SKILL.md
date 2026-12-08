---
name: seo-agentic-readiness
description: >-
  Checks whether automated agents (AI assistants browsing or acting for a user) can understand and use the site
  safely: semantic HTML and accessible labels, server-rendered key content, predictable URLs and forms, machine-readable
  facts, documented APIs or feeds, and clear rules for what automated clients may do. Use when preparing a site for AI agents.
---

# Agentic Readiness

## Purpose
Make the site's information and key tasks understandable and operable by automated agents acting for real users, without opening it to abuse.

## When to use
- The business expects users to reach it through AI assistants that browse, compare or complete tasks.
- Agents misread the site's prices, availability or steps.
- Planning an API, feed or structured endpoints for automated clients.
- Not for appearing in AI-generated answers: use `anvilos-seo:seo-geo`.

## Method
1. **List the tasks** an agent might do for a user: find a fact (price, hours, availability), compare options, book, buy, contact support.
2. **Check that facts are machine-readable:** key information in server-rendered HTML and in structured data that `jsonld_audit.py <page.html>` reports syntax-valid and that matches the page, not only in images or client-side scripts.
3. **Check semantics and labels:** headings, landmarks, buttons and form fields with accessible names; this is what agents (and screen readers) rely on. Use `meta_audit.py` and `link_extract.py <page.html> --base <site URL>` on saved pages for structure and links.
4. **Check predictability:** stable URLs, standard form controls, clear errors and confirmation steps, no essential actions behind hover-only menus.
5. **Offer structured access where it helps:** a documented API, product or availability feed, or sitemaps, with authentication and rate limits.
6. **Set rules for automated clients:** robots.txt and terms for crawlers (check with `robots_audit.py robots.txt`), and rate limits and bot protection for actions; sensitive actions (payments, account changes) always need the human user's confirmation and authentication.
7. **Report** each blocker with the task it breaks and the fix.

## Decision rules
- **Accessibility and agent-readiness overlap:** fixing labels and semantics helps both.
- **Agents act for users, so humans still confirm** sensitive actions; never remove authentication or confirmation for agents' convenience.
- **Facts in one place:** structured data and visible text must agree.
- **Structured access is documented and rate-limited,** not an open endpoint.
- **Bot protection stays** for abusive automation; readiness doesn't mean letting everything in.

## Checklist
- [ ] Agent tasks listed.
- [ ] Key facts in server-rendered HTML and valid structured data.
- [ ] Semantic structure and accessible labels checked.
- [ ] URLs, forms and errors predictable.
- [ ] Structured access (API, feed) considered and protected.
- [ ] Rules for automated clients set; sensitive actions need human confirmation.

## Anti-patterns
- **Prices only in images** or loaded by scripts after interaction.
- **Unlabelled icon buttons** and custom controls without roles.
- **Removing CAPTCHAs or confirmation** "so agents can buy".
- **Undocumented internal APIs** that agents scrape.
- **Structured data that contradicts the page.**

## Verification and evidence
- Run checks on saved pages via `anvilos-core:delivery-orchestrator`, for example `evidence run --task <id> --kind scan -- python <plugin>/scripts/jsonld_audit.py product.html`.
- Record blockers per task with page, element and fix; accessibility findings can go to the accessibility gate.

## Example
A restaurant group wants AI assistants to answer "is there a table for four at 7pm?". Findings: opening hours appear only in an image; the booking widget is an unlabelled iframe; the menu is a PDF. Fixes: hours in HTML and `Restaurant` JSON-LD with `openingHoursSpecification` (syntax-valid in `jsonld_audit.py`), a labelled booking form with standard controls, an HTML menu, and the booking provider's documented availability API linked for partners. Booking still requires the guest to confirm with their own details.

## Handoffs
- AI-answer visibility → `anvilos-seo:seo-geo`.
- Accessibility → `anvilos-quality:accessibility-audit`.
- APIs and feeds → `anvilos-engineering:api-contract-design`.
- AI-answer readiness agent → `anvilos-seo:seo-geo`.
