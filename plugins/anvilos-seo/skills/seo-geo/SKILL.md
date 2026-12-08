---
name: seo-geo
description: >-
  Generative engine optimisation (GEO): makes content easier for AI answer engines to understand, trust and cite:
  clear answers near the top, sourced facts, named authors, consistent entity information, structured data, and access
  rules the user has decided for AI crawlers, without promising citations or rankings. Use for AI search and citation readiness.
---

# AI Answer Engines (GEO)

## Purpose
Give AI search and answer engines clear, well-sourced, consistent content they can understand and attribute, while being honest that nobody controls whether they cite it.

## When to use
- The user wants their content to appear or be cited in AI-generated answers.
- Brand or product facts appear wrongly in AI answers.
- Deciding how to treat AI crawlers in robots.txt.
- Not for machine-operable interfaces for AI agents (forms, APIs, actions): use `anvilos-seo:seo-agentic-readiness`.

## Method
1. **Pick the questions that matter:** the questions customers ask that the site can answer authoritatively, from support, sales and Search Console data.
2. **Answer clearly:** a direct answer in the first paragraph, then detail; one topic per section with descriptive headings; definitions, steps, tables and specific numbers where useful.
3. **Source the facts:** cite primary sources, show dates and update content when facts change.
4. **Show who's behind it:** named authors with relevant expertise, an about page, contact details and editorial standards.
5. **Keep entity information consistent:** company name, products, prices and key facts match across the site, structured data and the profiles the user controls; mark up the organisation and products with JSON-LD that `jsonld_audit.py` reports syntax-valid, with required properties checked against the search engine's documentation.
6. **Decide AI crawler access with the user:** robots.txt rules for AI crawlers (which ones to allow or block for training or for answer retrieval) are a business decision; check the current rules with `robots_audit.py robots.txt`.
7. **Make content readable without scripts:** key text in the HTML, not only rendered client-side.
8. **Monitor honestly:** spot-check a fixed set of questions in AI tools the user uses, record date and wording of answers, and treat changes as observations, not proof.

## Decision rules
- **No promises:** citations and inclusion in AI answers can't be guaranteed or directly controlled.
- **What helps AI engines mostly helps people:** clarity, accuracy and sourcing.
- **Blocking or allowing AI crawlers is the user's decision,** with its trade-offs explained.
- **No hidden text or prompt-like instructions for AI** in pages; that's manipulation and can backfire.
- **Observations of AI answers are dated samples,** not metrics.

## Checklist
- [ ] Priority questions chosen from evidence.
- [ ] Clear answers early, with descriptive headings.
- [ ] Facts sourced and dated.
- [ ] Authorship and ownership visible.
- [ ] Entity information consistent; structured data valid.
- [ ] AI crawler rules decided by the user and checked.
- [ ] Key content in server-rendered HTML.
- [ ] Monitoring plan with dated samples.

## Anti-patterns
- **"We'll get you into ChatGPT answers"** as a promise.
- **Hidden "AI instructions"** in page text.
- **Contradictory facts** across pages and profiles.
- **Blocking all AI crawlers** without discussing what that gives up (or allowing all without discussing training use).
- **Treating one AI answer screenshot** as a trend.

## Verification and evidence
- Check robots rules and structured data via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind scan -- python <plugin>/scripts/robots_audit.py robots.txt` and `jsonld_audit.py about.html`.
- Record AI-answer spot checks as written evidence with date, tool and exact question.

## Example
A payroll software company finds AI answers quoting an old price. Actions: the pricing page states current prices in the first paragraph with an "updated" date; `Organization` and `Product` JSON-LD carry the same prices (syntax-valid in `jsonld_audit.py`); three outdated blog posts are updated or redirected; the user decides to allow AI retrieval crawlers but block training crawlers, and `robots_audit.py` confirms the rules. Monthly dated spot checks of five questions are recorded, with no promise about when answers update.

## Handoffs
- Agent-operable interfaces → `anvilos-seo:seo-agentic-readiness`.
- Structured data → `anvilos-seo:seo-schema`.
- Content quality → `anvilos-seo:seo-content`.
- AI-answer readiness agent → `anvilos-seo:seo-geo`.
