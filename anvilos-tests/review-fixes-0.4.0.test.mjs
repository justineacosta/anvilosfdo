// Regression tests for the 0.4.0 whole-branch review findings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './helpers/fixture.mjs';
import { parseFrontmatter } from '../plugins/anvilos-core/engine/lib/registry.mjs';
import { currentCatalog } from '../scripts/build-usage-catalog.mjs';

const read = (rel) => readFileSync(path.join(REPO_ROOT, rel), 'utf8');
const section = (body, name) => (body.split(`## ${name}\n`)[1] || '').split('\n## ')[0];

function allAgentFiles() {
  const out = [];
  for (const plugin of readdirSync(path.join(REPO_ROOT, 'plugins'))) {
    const dir = path.join(REPO_ROOT, 'plugins', plugin, 'agents');
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) if (f.endsWith('.md')) out.push(`plugins/${plugin}/agents/${f}`);
  }
  return out;
}

test('database-migrations: the migrate step keeps reading old data until the backfill is done', () => {
  const body = read('plugins/anvilos-operations/skills/database-migrations/SKILL.md');
  const migrate = body.split('\n').find((l) => l.includes('**Migrate:**'));
  assert.ok(migrate, 'Migrate step present');
  assert.doesNotMatch(migrate, /reads new;\s*backfill/, migrate);
  assert.match(migrate, /still reads old/);
  assert.ok(migrate.indexOf('backfill') < migrate.indexOf('switch reads'), migrate);
});

test('agent frontmatter tools agree with the ## Tools text for Write, Edit and Bash', () => {
  for (const rel of allAgentFiles()) {
    const { data, body } = parseFrontmatter(read(rel));
    const tools = (data.tools || '').split(',').map((s) => s.trim());
    const text = section(body, 'Tools');
    for (const t of ['Write', 'Edit', 'Bash']) {
      const granted = tools.includes(t);
      const named = new RegExp(`\\b${t}\\b`).test(text);
      assert.equal(named, granted, `${rel}: frontmatter ${granted ? 'grants' : 'lacks'} ${t} but ## Tools text ${named ? 'names' : 'omits'} it`);
    }
    if (/\(read-only\)/.test(text)) assert.ok(!tools.some((t) => ['Write', 'Edit', 'Bash'].includes(t)), `${rel} says read-only: ${tools}`);
  }
});

test('front page agent counts state that every agent has a full contract', () => {
  for (const rel of ['README.md', 'ANVILOS.md']) {
    const t = read(rel);
    assert.doesNotMatch(t, /16 with full orchestrator contracts/, rel);
    assert.match(t, /57 specialist agents, all with full contracts/, rel);
  }
});

test('skills do not present the PreToolUse guard as catching every migration or deploy command', () => {
  for (const rel of ['plugins/anvilos-operations/skills/database-migrations/SKILL.md', 'plugins/anvilos-operations/skills/release-management/references/deployment-release.md']) {
    const t = read(rel);
    assert.doesNotMatch(t, /the guard asks before (migration|sensitive) commands/i, rel);
    assert.match(t, /the operation approval is the control/i, rel);
  }
});

test('dependency-supply-chain: third-party CI actions are pinned to a full commit SHA', () => {
  const t = read('plugins/anvilos-quality/skills/dependency-supply-chain/SKILL.md');
  assert.doesNotMatch(t, /pin CI actions and base images to a version or digest/);
  assert.match(t, /full commit SHA/);
});

test('usage guide: ★ has one meaning (routed by default) and the generated catalog does not use it', () => {
  const guide = read('docs/anvilos/USAGE-GUIDE.md');
  assert.doesNotMatch(currentCatalog(guide), /★/);
  assert.doesNotMatch(guide, /★ = full contract/);
  assert.match(guide, /★ marks the 16 agents the orchestrator routes to by default/);
});
