import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './helpers/fixture.mjs';
import { QUESTIONS } from '../plugins/anvilos-core/engine/lib/contract.mjs';

const read = (rel) => readFileSync(path.join(REPO_ROOT, rel), 'utf8');
const ORCH = 'plugins/anvilos-core/skills/delivery-orchestrator';
const ENGINE_CMD = 'node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs"';
const SECTIONS = ['Purpose', 'Golden rules', 'Proportionality', 'Operating loop', 'Delivery Intelligence Contract', 'Capability selection', 'Delegation', 'Parallel work', 'Approvals and sensitive operations', 'Quality and evidence', 'Recovery', 'Reporting', 'Engine unavailable'];

function walk(dir, pred, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, pred, out); else if (pred(p)) out.push(p);
  }
  return out;
}
const skillAndCommandFiles = () => walk(path.join(REPO_ROOT, 'plugins'), p => p.endsWith('SKILL.md') || /[\\/]commands[\\/][^\\/]+\.md$/.test(p));

test('orchestrator skill contains all 13 section headings in order', () => {
  const md = read(`${ORCH}/SKILL.md`);
  let last = -1;
  for (const s of SECTIONS) {
    const i = md.indexOf(`## ${s}`);
    assert.ok(i > last, `section "${s}" present and in order`);
    last = i;
  }
  assert.match(md, /^---\nname: delivery-orchestrator\n/);
});

test('orchestrator skill references every contract question q01–q10 and the engine command', () => {
  const md = read(`${ORCH}/SKILL.md`);
  for (let i = 1; i <= 10; i++) assert.ok(md.includes(`q${String(i).padStart(2, '0')}`), `q${i}`);
  assert.ok(md.includes(ENGINE_CMD));
  for (const r of ['contract.md', 'lifecycle.md', 'delegation.md', 'cli.md']) {
    assert.ok(existsSync(path.join(REPO_ROOT, ORCH, 'references', r)), r);
    assert.ok(md.includes(`references/${r}`), `links ${r}`);
  }
});

test('contract.md contains all ten spec question titles verbatim', () => {
  const md = read(`${ORCH}/references/contract.md`);
  for (const q of QUESTIONS) {
    assert.ok(md.includes(q.title.toUpperCase()) || md.includes(q.title), q.title);
    assert.ok(md.includes(q.output), q.output);
  }
  assert.match(md, /Never fabricate answers, approvals, evidence, or completed work/);
});

test('no skill or command references node scripts/anvilos.mjs', () => {
  for (const f of skillAndCommandFiles()) assert.ok(!readFileSync(f, 'utf8').includes('node scripts/anvilos.mjs'), path.relative(REPO_ROOT, f));
});

test('engine-invoking skills use ENGINE_CMD, and only inside anvilos-core', () => {
  for (const f of skillAndCommandFiles()) {
    const text = readFileSync(f, 'utf8');
    if (!text.includes('engine/cli.mjs')) continue;
    const inCore = /plugins[\\/]anvilos-core[\\/]/.test(f);
    assert.ok(inCore, `${path.relative(REPO_ROOT, f)} references the engine path outside anvilos-core (CLAUDE_PLUGIN_ROOT would point at the wrong plugin)`);
    assert.ok(text.includes(ENGINE_CMD), `${path.relative(REPO_ROOT, f)} uses ENGINE_CMD`);
  }
});

test('new skills exist with name and description; routing points at them', () => {
  for (const s of ['change-impact-analysis', 'delivery-retrospective']) {
    const md = read(`plugins/anvilos-core/skills/${s}/SKILL.md`);
    assert.match(md, new RegExp(`^---\\nname: ${s}\\n`));
    assert.match(md, /\ndescription: /);
  }
  const routing = JSON.parse(read('plugins/anvilos-core/engine/data/routing.json')).intents;
  assert.deepEqual(routing['change-impact'].primary, ['anvilos-core:change-impact-analysis']);
  assert.deepEqual(routing.retrospective.primary, ['anvilos-core:delivery-retrospective']);
});

test('retrospective skill never edits policies; plan-canvas delegates engine work to anvilos-core', () => {
  assert.match(read('plugins/anvilos-core/skills/delivery-retrospective/SKILL.md'), /never (edit|change)/i);
  const pc = read('plugins/anvilos-engineering/skills/plan-canvas/SKILL.md');
  assert.match(pc, /canvas render/);
  assert.match(pc, /anvilos-core:delivery-orchestrator/);
  assert.match(pc, /approve design --statement/);
  assert.match(pc, /publish_files/);
});

test('every SKILL.md has name and description frontmatter', () => {
  for (const f of walk(path.join(REPO_ROOT, 'plugins'), p => p.endsWith('SKILL.md'))) {
    const t = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
    const fm = t.slice(4, t.indexOf('\n---', 4));
    assert.match(fm, /^name:\s*\S/m, f);
    assert.match(fm, /^description:\s*\S/m, f);
  }
});
