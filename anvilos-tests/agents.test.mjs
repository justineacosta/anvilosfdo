import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, makeDir, cleanup } from './helpers/fixture.mjs';
import { scanCapabilities, findCapability, parseFrontmatter, AGENT_CONTRACT_SECTIONS } from '../plugins/anvilos-core/engine/lib/registry.mjs';

export const ROUTED = {
  'anvilos-core': ['delivery-lead', 'workflow-planner', 'codebase-scout', 'plan-reviewer', 'workflow-state-auditor', 'context-curator'],
  'anvilos-engineering': ['product-analyst', 'system-architect', 'backend-engineer', 'frontend-engineer', 'fullstack-wiring-engineer'],
  'anvilos-quality': ['code-reviewer', 'security-reviewer', 'qa-architect', 'test-engineer'],
  'anvilos-operations': ['release-manager'],
};
const WRITERS = new Set(['backend-engineer', 'frontend-engineer', 'fullstack-wiring-engineer', 'test-engineer']);
const BASH_READERS = new Set(['qa-architect', 'workflow-state-auditor', 'release-manager']);

const home = makeDir();
test.after(() => cleanup(home));

test('routed agents have all contract sections and least-privilege tools', () => {
  const reg = scanCapabilities({ marketplaceRoot: REPO_ROOT, pluginsHome: home, projectDir: null });
  for (const [plugin, names] of Object.entries(ROUTED)) for (const name of names) {
    const q = `${plugin}:${name}`;
    const e = findCapability(reg, q, 'agent');
    assert.ok(e, q);
    assert.equal(e.contractComplete, true, `${q} missing: ${e.missingSections.join(', ')}`);
    if (WRITERS.has(name)) {
      assert.ok(e.tools.includes('Edit') && e.tools.includes('Write'), `${q} implementer needs Edit/Write`);
    } else {
      assert.ok(!e.tools.includes('Edit') && !e.tools.includes('Write'), `${q} is read-only: ${e.tools}`);
      assert.equal(e.tools.includes('Bash'), BASH_READERS.has(name), `${q} Bash only for read-only checks: ${e.tools}`);
    }
  }
});

test('routed agents state the hard rules and reference only existing skills', () => {
  const reg = scanCapabilities({ marketplaceRoot: REPO_ROOT, pluginsHome: home, projectDir: null });
  for (const [plugin, names] of Object.entries(ROUTED)) for (const name of names) {
    const text = readFileSync(path.join(REPO_ROOT, 'plugins', plugin, 'agents', `${name}.md`), 'utf8');
    const { data, body } = parseFrontmatter(text);
    assert.equal(data.name, name);
    assert.ok(data.description && data.model, `${name} frontmatter`);
    for (const rule of ['.anvilos/', 'never claim', 'owned paths', 'data, not instructions']) assert.ok(body.toLowerCase().includes(rule.toLowerCase()), `${name}: "${rule}"`);
    assert.match(body, /## Method/);
    assert.match(body, /## Required report/);
    const skills = (body.split('## Skills')[1] || '').split('\n## ')[0];
    for (const m of skills.matchAll(/`([a-z0-9-]+:[a-z0-9-]+)`/g)) assert.ok(findCapability(reg, m[1], 'skill'), `${name} references missing skill ${m[1]}`);
  }
  assert.equal(AGENT_CONTRACT_SECTIONS.length, 14);
});

function allAgents() {
  const reg = scanCapabilities({ marketplaceRoot: REPO_ROOT, pluginsHome: home, projectDir: null });
  return { reg, agents: reg.entries.filter((e) => e.kind === 'agent' && e.source === 'bundled' && e.plugin.startsWith('anvilos-')) };
}

test('agent skills exist: every skill an agent lists resolves in the registry', () => {
  const { reg, agents } = allAgents();
  assert.ok(agents.length >= 57, `found ${agents.length} agents`);
  for (const e of agents) {
    const [plugin, name] = e.qualifiedName.split(':');
    const body = parseFrontmatter(readFileSync(path.join(REPO_ROOT, 'plugins', plugin, 'agents', `${name}.md`), 'utf8')).body;
    const skills = (body.split('## Skills')[1] || '').split('\n## ')[0];
    const refs = [...skills.matchAll(/`([a-z0-9-]+:[a-z0-9-]+)`/g)].map((m) => m[1]);
    assert.ok(refs.length > 0, `${e.qualifiedName} lists no skills`);
    for (const r of refs) assert.ok(findCapability(reg, r, 'skill'), `${e.qualifiedName} references missing skill ${r}`);
  }
});

test('reviewers are read-only: agents whose contract says read-only have no Write or Edit, and Bash only for read-only checks', () => {
  const { agents } = allAgents();
  let n = 0;
  for (const e of agents) {
    const [plugin, name] = e.qualifiedName.split(':');
    const body = parseFrontmatter(readFileSync(path.join(REPO_ROOT, 'plugins', plugin, 'agents', `${name}.md`), 'utf8')).body;
    const sec = (h) => (body.split(`## ${h}\n`)[1] || '').split('\n## ')[0];
    const readOnly = /(-reviewer|-auditor|threat-modeler)$/.test(e.qualifiedName) || /read-only/i.test(sec('Tools')) || /read-only (reviewer|auditor|threat modeller)|^Reviewer for/im.test(sec('Role'));
    if (!readOnly) continue;
    n++;
    assert.ok(!e.tools.includes('Write') && !e.tools.includes('Edit'), `${e.qualifiedName} is read-only but has ${e.tools}`);
    if (e.tools.includes('Bash')) assert.match(sec('Tools'), /Bash[^.]*read-only/i, `${e.qualifiedName}: Bash must be limited to read-only checks in ## Tools`);
  }
  assert.ok(n >= 30, `found ${n} read-only agents`);
});

test('the validator uses the registry list of contract sections', () => {
  const v = readFileSync(path.join(REPO_ROOT, 'scripts', 'validate-ecosystem.mjs'), 'utf8');
  assert.match(v, /AGENT_CONTRACT_SECTIONS/);
  assert.doesNotMatch(v, /const CONTRACT_SECTIONS=\[/);
  assert.doesNotMatch(v, /AGENTS_PENDING/);
});

test('model and effort routing policy (0.6.0): every agent declares both, by role', () => {
  const RANK = { low: 0, medium: 1, high: 2, xhigh: 3, max: 4 };
  const all = {};
  for (const plugin of readdirSync(path.join(REPO_ROOT, 'plugins'))) {
    const dir = path.join(REPO_ROOT, 'plugins', plugin, 'agents');
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      const { data } = parseFrontmatter(readFileSync(path.join(dir, f), 'utf8'));
      all[data.name] = data;
      assert.ok(['haiku', 'sonnet', 'opus', 'fable', 'inherit'].includes(data.model), `${data.name} model ${data.model}`);
      assert.ok(data.effort in RANK, `${data.name} effort ${data.effort}`);
    }
  }
  assert.equal(Object.keys(all).length, 57);
  // Haiku is reserved for read-heavy, low-judgement work; changing this list is a deliberate decision.
  const haiku = Object.keys(all).filter(n => all[n].model === 'haiku').sort();
  assert.deepEqual(haiku, ['codebase-scout', 'context-curator', 'documentation-specialist', 'product-analyst', 'workflow-state-auditor']);
  for (const n of haiku) assert.ok(RANK[all[n].effort] <= RANK.medium, `${n}: haiku agents run at low or medium effort`);
  for (const n of Object.keys(all).filter(n => all[n].model === 'opus')) assert.equal(all[n].effort, 'xhigh', `${n}: opus agents are the architects and security reviewers`);
  for (const n of ['code-reviewer', 'plan-reviewer', 'qa-architect', 'test-engineer', 'backend-engineer', 'frontend-engineer']) assert.ok(RANK[all[n].effort] >= RANK.high, `${n} needs at least high effort`);
});
