// Regression tests for the 0.4.1 review minors fixed in 0.4.2, and SEO script usage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './helpers/fixture.mjs';

const read = (rel) => readFileSync(path.join(REPO_ROOT, rel), 'utf8');
const SEO = 'plugins/anvilos-seo';

function seoFiles() {
  const out = [];
  for (const d of readdirSync(path.join(REPO_ROOT, SEO, 'skills'))) out.push(`${SEO}/skills/${d}/SKILL.md`);
  for (const f of readdirSync(path.join(REPO_ROOT, SEO, 'agents'))) if (f.endsWith('.md')) out.push(`${SEO}/agents/${f}`);
  return out.filter(rel => existsSync(path.join(REPO_ROOT, rel)));
}

test('seo script usages match the scripts', () => {
  const scripts = new Set(readdirSync(path.join(REPO_ROOT, SEO, 'scripts')).filter(f => f.endsWith('.py')));
  for (const rel of seoFiles()) {
    const t = read(rel);
    for (const [, name] of t.matchAll(/\b([a-z_]+\.py)\b/g)) assert.ok(scripts.has(name), `${rel} names ${name}, which isn't in ${SEO}/scripts`);
    for (const line of t.split('\n').filter(l => /link_extract\.py [^`]*</.test(l) || /python [^`]*link_extract\.py/.test(l))) assert.match(line, /--base/, `${rel}: link_extract.py needs --base: ${line.trim()}`);
    for (const [, v] of t.matchAll(/--dimension (\S+?)[`\s)]/g)) assert.ok(['query', 'page', 'query|page'].includes(v), `${rel}: --dimension ${v}`);
  }
});

test('workflow-authoring describes WORKFLOW-CATALOG and resumability accurately', () => {
  const t = read('plugins/anvilos-core/skills/workflow-authoring/SKILL.md');
  assert.doesNotMatch(t, /Regenerate `docs\/anvilos\/WORKFLOW-CATALOG\.md`/);
  assert.doesNotMatch(t, /each phase writes its result so a rerun can skip finished phases/);
  assert.match(t, /WORKFLOW-CATALOG\.md` by hand/);
});

test('ai-automation calibrates its confidence threshold on the labelled set', () => {
  assert.match(read('plugins/anvilos-domain-packs/skills/ai-engineering/references/ai-automation-engineering.md'), /calibrate the (confidence )?threshold on the labelled set/i);
});

test('skill-authoring writes the repo form of registry audit', () => {
  assert.match(read('plugins/anvilos-core/skills/skill-authoring/SKILL.md'), /node plugins\/anvilos-core\/engine\/cli\.mjs registry audit --out docs\/anvilos\/CAPABILITY-AUDIT\.md/);
});

test('incident-response names the approval class for a production flag change', () => {
  assert.match(read('plugins/anvilos-operations/skills/incident-response/SKILL.md'), /flag[^.]*`?external-write`?/i);
});

test('tool-discovery example states that the user asked for the pull request', () => {
  assert.match(read('plugins/anvilos-integrations/skills/tool-discovery/SKILL.md'), /The user asked .*pull request/);
});

test('the 0.4.0 validation line counts Node tests only', () => {
  const t = read('docs/anvilos/VALIDATION-REPORT.md');
  assert.doesNotMatch(t, /361 tests pass \(Node and Python\)/);
  assert.match(t, /367 Node tests and 10 Python tests pass/);
});

test('SEO agents match their skills and tools', () => {
  const scripts = new Set(readdirSync(path.join(REPO_ROOT, SEO, 'scripts')).filter(f => f.endsWith('.py')));
  for (const f of readdirSync(path.join(REPO_ROOT, SEO, 'agents')).filter(x => x.endsWith('.md'))) {
    const t = read(`${SEO}/agents/${f}`);
    const tools = (/^tools:\s*(.+)$/m.exec(t)?.[1] || '').split(',').map(s => s.trim());
    const sec = (h) => (t.split(`## ${h}\n`)[1] || '').split('\n## ')[0];
    assert.match(sec('Skills'), /`anvilos-seo:[a-z-]+`/, `${f} lists no SEO skill`);
    const named = [...(sec('Method') + sec('Responsibilities')).matchAll(/\b([a-z_]+\.py)\b/g)].map(m => m[1]);
    if (named.length) assert.ok(tools.includes('Bash'), `${f} names scripts but has no Bash`);
    if (tools.includes('Bash')) assert.ok([...sec('Method').matchAll(/\b([a-z_]+\.py)\b/g)].some(m => scripts.has(m[1])), `${f} has Bash but its Method names no real script`);
  }
});
