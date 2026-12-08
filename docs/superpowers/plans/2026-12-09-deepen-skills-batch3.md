# Deepen Skills, Batch 3 (0.4.2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite the last 21 SEO skills to the skill standard, deepen the 12 SEO agents to match them, fix the chosen 0.4.1 review minors, and release 0.4.2, which finishes the deepen-skills project.

**Architecture:** Same as batches 1–2: each content task unpends its skills and lowers `PENDING_CAP` (RED), rewrites them (GREEN), regenerates the catalog and audit, and commits. Task 1 adds the SEO-script test and the minor fixes first so later tasks run under them.

**Tech Stack:** Markdown skills and agents; Node `node:test`; the local Python SEO scripts.

**Spec:** `docs/superpowers/specs/2026-12-09-deepen-skills-agents-design.md` (approved). Earlier plans: batch 1 and batch 2 in `docs/superpowers/plans/`.

## Global Constraints

- Skill standard, banned template phrases, plugin boundary, full engine command forms and handoff rules: as in the batch-2 plan's Global Constraints.
- **SEO rules:** no crawling or external fetching without an approved, rate-limited tool; never invent rankings, traffic, search volumes, difficulty, backlink scores or citations; label every number with its source and date; indexability problems outrank content advice.
- **SEO scripts** (from the installed plugin's `scripts/` folder, run via `anvilos-core:delivery-orchestrator` as `evidence run --task <id> --kind scan -- python <plugin>/scripts/<script>.py …`):
  - `sitemap_audit.py <file>`, `robots_audit.py <file>`, `meta_audit.py <file>`, `jsonld_audit.py <file>`, `hreflang_audit.py <file>`;
  - `link_extract.py <file> --base <url>` (`--base` is required);
  - `gsc_csv_summary.py <file> [--dimension query|page]`;
  - `url_safety.py <url> [--allow-local]` (DNS preflight only, no fetch).
- `PENDING_CAP` ends at 0; `PENDING` ends empty.
- **Version:** 0.4.2 in every version field.

## Review Focus

1. **A script invoked with wrong arguments or a non-existent script** (for example `link_extract.py` without `--base`): pinned in Task 1 (`seo script usages match the scripts`).
2. **An SEO skill or agent presenting estimates as data** or implying crawling: the reviewer checks wording; the skills state the rules.
3. **An SEO agent whose Method runs scripts without Bash, or whose Skills don't match the skills it relies on:** pinned in Task 6 (`SEO agents match their skills and tools`) plus the existing tools/text agreement test.
4. **Engine commands in agents, commands or fenced blocks written in short form:** pinned in Task 1 (extended command-form test).
5. **Programmatic SEO advice that produces doorway pages:** the reviewer checks `seo-programmatic`.

---

### Task 1: SEO-script test, full command forms everywhere, accuracy minors

**Files:** `anvilos-tests/skill-depth.test.mjs`, a new `anvilos-tests/review-fixes-0.4.2.test.mjs`; `plugins/anvilos-operations/agents/release-manager.md`, `plugins/anvilos-operations/commands/release.md`, `plugins/anvilos-core/skills/delivery-orchestrator/SKILL.md`; `plugins/anvilos-core/skills/{workflow-authoring,skill-authoring}/SKILL.md`, `plugins/anvilos-domain-packs/skills/ai-automation-engineering/SKILL.md`, `plugins/anvilos-operations/skills/incident-response/SKILL.md`, `plugins/anvilos-integrations/skills/tool-discovery/SKILL.md`; `docs/anvilos/VALIDATION-REPORT.md`.

- [ ] **Step 1: Write the tests.**
  - `seo script usages match the scripts`: every `<script>.py` named in an SEO skill or agent exists in `plugins/anvilos-seo/scripts/`; every `link_extract.py` usage includes `--base`; every `--dimension` value is `query` or `page`.
  - The command-form check covers skills (all, including fenced code blocks), agents and commands: `approve --op` spans need `--statement`, `cr approve` needs a `CR-` id, `contract answer` needs `--status`.
  - `ENGINE_GROUPS` adds `registry|status|debt|budget|delivery|recover|checkpoint|guard|canvas|approvals|reject|accept`.
  - Accuracy checks: workflow-authoring doesn't say WORKFLOW-CATALOG is regenerated or that phases persist results; ai-automation says to calibrate the threshold on the labelled set; skill-authoring writes `node plugins/anvilos-core/engine/cli.mjs registry audit` for this repo; incident-response names an approval class for a production flag change (`external-write`); tool-discovery's example says the user asked for the pull request; the VALIDATION-REPORT 0.4.0 line says "Node tests".
- [ ] **Step 2: Run.** Expected: FAIL on the three short forms and each accuracy check.
- [ ] **Step 3: Fix** each file.
- [ ] **Step 4: Run** `npm test` and `npm run validate`. Expected: PASS.
- [ ] **Step 5: Commit:** `test: SEO script usage, full command forms everywhere, accuracy fixes`

### Task 2: Technical SEO skills (6)

`seo-technical`, `seo-sitemap`, `seo-images`, `seo-international`, `seo-schema`, `seo-page`. Unpend; `PENDING_CAP` 21 → 15; RED; rewrite; regenerate; GREEN; commit `feat(seo): deepen the technical SEO skills`. Anchors: robots vs noindex vs canonical, redirect chains, rendering (`robots_audit.py`, `meta_audit.py`); sitemap validity, indexable-only URLs, `lastmod` honesty (`sitemap_audit.py`); alt text, formats, dimensions and lazy loading; hreflang return links, codes, `x-default` (`hreflang_audit.py`); JSON-LD validity and matching visible content (`jsonld_audit.py`); one page's intent, metadata, headings, internal links (`meta_audit.py`, `link_extract.py --base`).

### Task 3: Content SEO skills (6)

`seo-content`, `seo-content-brief`, `seo-keyword-research`, `seo-topic-clusters`, `seo-sxo`, `seo-programmatic`. Cap 15 → 9. Commit `feat(seo): deepen the content SEO skills`. Anchors: intent match, usefulness and accuracy; briefs with audience, intent, outline, sources and links; keyword data only from supplied tools with source and date; pillar and cluster linking; search-to-task experience and trust; programmatic pages only with unique value per page, indexation controls and quality thresholds (no doorway pages).

### Task 4: Market and data SEO skills (6)

`seo-analytics`, `seo-drift`, `seo-backlinks`, `seo-competitor`, `seo-local`, `seo-ecommerce`. Cap 9 → 3. Commit `feat(seo): deepen the market and data SEO skills`. Anchors: Search Console exports (`gsc_csv_summary.py --dimension query|page`), date ranges and sampling caveats; baselines and change detection; supplied link data only, no link schemes; named competitors with supplied evidence; NAP consistency and LocalBusiness schema, no fake reviews; facets, canonicals, out-of-stock handling and product schema.

### Task 5: Audit and AI-answer skills (3)

`seo-audit` (keeps and links its existing `references/`), `seo-geo`, `seo-agentic-readiness`. Cap 3 → 0; `PENDING` empty. Commit `feat(seo): deepen the audit and AI-answer skills`. Anchors: scoped audit with evidence, severity and prioritised fixes; AI-answer readiness without promising citations; machine-readable access (robots rules for AI crawlers, structured data, clean HTML) without overstating effects.

### Task 6: Deepen the 12 SEO agents

**Files:** `plugins/anvilos-seo/agents/*.md`.

- [ ] **Step 1: Write the test** `SEO agents match their skills and tools`: each SEO agent's `## Skills` lists at least one SEO skill it relies on; an agent whose Method or Responsibilities name a script has Bash; an agent with Bash names at least one real script in its Method.
- [ ] **Step 2: Run.** Expected: FAIL for agents whose Methods don't name the scripts they're given Bash for.
- [ ] **Step 3: Rewrite** each agent's Responsibilities, Method and Quality expectations to match its skills: concrete script commands with correct arguments for Bash agents, and the SEO rules for all. Keep the 14 sections, the standard Permissions and the existing tools unless the text and test show a mismatch (record any tool change as a ruling).
- [ ] **Step 4: Run** `npm test` and `npm run validate`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(seo): SEO agents match the deepened skills`

### Task 7: Docs and 0.4.2

- [ ] Bump every version field to 0.4.2; update CHANGELOG (0.4.2), VALIDATION-REPORT (0.4.2 section), the CAPABILITY-AUDIT assessment line (no template skills remain), AGENT-REGISTRY (SEO agents deepened) and USAGE-GUIDE §8.6 rows where an SEO skill's purpose changed materially; check the rest of the DOCS-MAINTENANCE matrix.
- [ ] Regenerate the catalog, audit and page; run `npm run validate`, `npm test`, `npm run evals`, `node scripts/build-usage-catalog.mjs --check` and `claude plugin validate` on all 7 plugins. Expected: PASS.
- [ ] Commit: `docs: 0.4.2 deepened SEO skills and agents`

### Task 8: Review, PR and merge

- [ ] Fresh Opus reviewer on the whole branch with this Review Focus; re-grade; fix Critical and Important findings test-first in one pass; ledger the minors.
- [ ] PR with required CI checks; merge with a merge commit; verify on `main`.
- [ ] Ask before republishing the usage-guide page.
