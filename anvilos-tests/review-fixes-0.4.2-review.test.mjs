// Regression tests for the 0.4.2 whole-branch review findings (skill and agent claims about the SEO scripts, and docs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './helpers/fixture.mjs';

const read = (rel) => readFileSync(path.join(REPO_ROOT, rel), 'utf8');
const S = 'plugins/anvilos-seo';

test('images are inventoried from the saved HTML, not with link_extract.py; meta_audit.py is not claimed to see render-critical tags', () => {
  for (const rel of [`${S}/skills/seo-images/SKILL.md`, `${S}/agents/seo-performance.md`]) {
    const t = read(rel);
    assert.doesNotMatch(t, /link_extract\.py[^\n]*inventor(y|ies) images|Inventory images and their attributes with `python <plugin>\/scripts\/link_extract\.py/i, rel);
    assert.match(t, /<img>/, rel);
  }
  assert.doesNotMatch(read(`${S}/agents/seo-performance.md`), /render-critical tags/);
});

test('jsonld_audit.py is described as a syntax check, not full validation', () => {
  for (const rel of [`${S}/skills/seo-local/SKILL.md`, `${S}/skills/seo-geo/SKILL.md`, `${S}/skills/seo-agentic-readiness/SKILL.md`]) {
    const t = read(rel);
    assert.doesNotMatch(t, /confirms valid markup|`jsonld_audit\.py` valid|(?<!syntax-)valid in `jsonld_audit\.py`|`jsonld_audit\.py`-validated|in valid structured data \(`jsonld_audit/, rel);
    assert.match(t, /syntax-valid/, rel);
  }
});

test('meta_audit.py is not used to check name, address and phone, and sitemap_audit.py is not used to list URLs', () => {
  assert.doesNotMatch(read(`${S}/skills/seo-local/SKILL.md`), /run `meta_audit\.py` and read the saved pages to confirm name, address and phone/);
  assert.match(read(`${S}/skills/seo-local/SKILL.md`), /doesn't extract name, address or phone/);
  for (const rel of [`${S}/skills/seo-ecommerce/SKILL.md`, `${S}/agents/seo-ecommerce.md`]) {
    const t = read(rel);
    assert.doesNotMatch(t, /sitemaps exclude filter URLs with `(python <plugin>\/scripts\/)?sitemap_audit\.py/, rel);
    assert.match(t, /sitemap_audit\.py` doesn't list URLs/, rel);
  }
});

test('the seo hub explains that a non-zero script exit includes advisory items', () => {
  assert.match(read(`${S}/skills/seo/SKILL.md`), /code 1 [^.]*advisory/i);
});

test('the seo-schema agent proposes snippets instead of re-running scripts on files it cannot write', () => {
  const t = read(`${S}/agents/seo-schema.md`);
  assert.doesNotMatch(t, /re-run the script on them/);
  assert.match(t, /implementer re-runs/);
});

test('SEO agents say how to find the scripts folder', () => {
  for (const f of readdirSync(path.join(REPO_ROOT, S, 'agents')).filter(x => x.endsWith('.md'))) assert.match(read(`${S}/agents/${f}`), /Glob `\*\*\/anvilos-seo\/scripts\/\*\.py`/, f);
});

test('faceted navigation stops crawling of facets that never need indexing', () => {
  const t = read(`${S}/skills/seo-ecommerce/SKILL.md`);
  assert.match(t, /robots\.txt/);
  assert.match(t, /never rely on `noindex`/);
});

test('programmatic pages need a real service area, a data-based threshold and human sample review', () => {
  const t = read(`${S}/skills/seo-programmatic/SKILL.md`);
  assert.match(t, /actually serves/);
  assert.match(t, /distinct data values/);
  assert.match(t, /person reviews a sample/);
  assert.doesNotMatch(t, /at least five fields filled and one unique paragraph/);
});

test('example wording: no page split from a query export, and average position is not a rank', () => {
  assert.doesNotMatch(read(`${S}/skills/seo-keyword-research/SKILL.md`), /3,100 impressions, split between two blog posts/);
  assert.doesNotMatch(read(`${S}/skills/seo-page/references/seo-sxo.md`), /ranks third/);
});

test('hreflang guidance matches what the script checks; es-la is valid but means Laos', () => {
  const t = read(`${S}/skills/seo-international/SKILL.md`);
  assert.doesNotMatch(t, /`en-uk` and `es-la` are not valid codes/);
  assert.match(t, /`es-la` is valid but means Spanish for Laos/);
  assert.match(read(`${S}/agents/seo-international.md`), /return links need the other pages/);
});

test('docs say SEO agents are instructed to limit Bash, and SECURITY-MODEL notes it', () => {
  for (const rel of ['docs/anvilos/AGENT-REGISTRY.md', 'docs/anvilos/USAGE-GUIDE.md', 'docs/anvilos/CHANGELOG.md']) {
    const t = read(rel);
    assert.doesNotMatch(t, /Bash limited to (those|the) local|has Bash only for those local/, rel);
    assert.match(t, /instructed to use Bash only/, rel);
  }
  assert.match(read('docs/anvilos/SECURITY-MODEL.md'), /SEO agents[^.]*Bash/);
});

test('agents, commands and skill references write gate approvals in full', () => {
  const files = [];
  for (const plugin of readdirSync(path.join(REPO_ROOT, 'plugins'))) {
    for (const kind of ['agents', 'commands']) {
      try { for (const f of readdirSync(path.join(REPO_ROOT, 'plugins', plugin, kind))) if (f.endsWith('.md')) files.push(`plugins/${plugin}/${kind}/${f}`); } catch {}
    }
    try {
      for (const sk of readdirSync(path.join(REPO_ROOT, 'plugins', plugin, 'skills'))) {
        try { for (const f of readdirSync(path.join(REPO_ROOT, 'plugins', plugin, 'skills', sk, 'references'))) if (f.endsWith('.md')) files.push(`plugins/${plugin}/skills/${sk}/references/${f}`); } catch {}
      }
    } catch {}
  }
  assert.ok(files.some(f => f.includes('/references/')), 'references scanned');
  for (const rel of files) {
    for (const [span] of read(rel).matchAll(/`[^`\n]*\b(?:ENGINE )?approve (?:scope|architecture|design|implementation|release|--op)\b[^`\n]*`/g)) assert.match(span, /--statement/, `${rel}: ${span}`);
  }
});
