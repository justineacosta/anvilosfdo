import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { makeDir, cleanup, writeFile, runEngine, REPO_ROOT } from '../helpers/fixture.mjs';
import { scanCapabilities, findCapability, route, renderAudit, AGENT_CONTRACT_SECTIONS } from '../../plugins/anvilos-core/engine/lib/registry.mjs';
import { defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { loadData } from '../../plugins/anvilos-core/engine/lib/data.mjs';

const cfg = defaultConfig();
const emptyHome = makeDir();
const bundled = () => scanCapabilities({ marketplaceRoot: REPO_ROOT, pluginsHome: emptyHome, projectDir: null });

test.after(() => cleanup(emptyHome));

test('scan of this repo finds the v0.1.0 inventory', () => {
  const reg = bundled();
  const count = (kind) => reg.entries.filter(e => e.source === 'bundled' && e.kind === kind).length;
  assert.equal(count('skill'), 87, `skills ${count('skill')}`); // 0.6.0: 7 merges, 8 methods folded into engineering-methods, managed-agents-export added; 0.7.0: anvilos-settings
  assert.equal(count('agent'), 57);
  assert.ok(count('command') >= 18);
  assert.equal(count('workflow'), 13);
  assert.ok(count('playbook') >= 23);
  assert.ok(count('template') >= 9);
  assert.ok(count('hook') >= 2);
  const reviewer = findCapability(reg, 'anvilos-quality:code-reviewer', 'agent');
  assert.equal(reviewer.location, 'plugins/anvilos-quality/agents/code-reviewer.md');
  assert.deepEqual(reviewer.tools, ['Read', 'Grep', 'Glob']);
  assert.equal(reviewer.model, 'sonnet');
});

test('agent contractComplete false with missingSections for boilerplate agent', () => {
  const proj = makeDir();
  try {
    writeFile(proj, '.claude/agents/boiler.md', '---\nname: boiler\ndescription: Old boilerplate agent.\ntools: Read\n---\n# Boiler\n\n## Mission\nDo things.\n\n## Required output\n- A report.\n');
    const boiler = findCapability(scanCapabilities({ marketplaceRoot: REPO_ROOT, pluginsHome: emptyHome, projectDir: proj }), 'project:boiler', 'agent');
    assert.equal(boiler.contractComplete, false);
    assert.deepEqual(boiler.missingSections, AGENT_CONTRACT_SECTIONS);
  } finally { cleanup(proj); }
});

test('every bundled agent has a complete contract', () => {
  const incomplete = bundled().entries.filter(e => e.source === 'bundled' && e.kind === 'agent' && !e.contractComplete).map(e => e.qualifiedName);
  assert.deepEqual(incomplete, []);
});

test('installed plugin overrides bundled for bare name per preference', () => {
  const home = makeDir();
  try {
    writeFile(home, 'cache/sp/superpowers/1.0.0/.claude-plugin/plugin.json', JSON.stringify({ name: 'superpowers' }));
    writeFile(home, 'cache/sp/superpowers/1.0.0/skills/brainstorming/SKILL.md', '---\nname: brainstorming\ndescription: >-\n  Explore ideas\n  before building.\n---\n# B');
    const reg = scanCapabilities({ marketplaceRoot: REPO_ROOT, pluginsHome: home, projectDir: null });
    assert.equal(reg.installedStatus, 'known');
    const b = findCapability(reg, 'brainstorming', 'skill', cfg);
    assert.equal(b.source, 'installed');
    assert.equal(b.qualifiedName, 'superpowers:brainstorming');
    assert.equal(b.description, 'Explore ideas before building.');
    // 0.6.0: no bundled copy any more, so the installed skill wins whatever the preference order.
    const bundledFirst = { ...cfg, capabilityPreference: ['bundled', 'installed', 'project'] };
    assert.equal(findCapability(reg, 'brainstorming', 'skill', bundledFirst).qualifiedName, 'superpowers:brainstorming');
  } finally { cleanup(home); }
});

test('core methods fall back to anvilos-core:engineering-methods when nothing is installed', () => {
  const reg = scanCapabilities({ marketplaceRoot: REPO_ROOT, pluginsHome: path.join(emptyHome, 'none'), projectDir: null });
  for (const m of ['brainstorming', 'writing-plans', 'test-driven-development', 'systematic-debugging', 'anvilos-core:worktree-management']) {
    const e = findCapability(reg, m, 'skill', cfg);
    assert.equal(e.qualifiedName, 'anvilos-core:engineering-methods', m);
    assert.equal(e.method, m.replace('anvilos-core:', ''));
  }
  assert.equal(findCapability(reg, 'brainstorming', 'agent', cfg), null, 'agents never fall back');
  assert.equal(findCapability(reg, 'superpowers:brainstorming', 'skill', cfg), null, 'other plugins never fall back');
  assert.equal(findCapability(reg, '$comment', 'skill', cfg), null);
  const r = route(reg, 'defect', cfg);
  assert.ok(r.primary.some(e => e.qualifiedName === 'anvilos-core:engineering-methods' && e.method === 'systematic-debugging'));
  assert.ok(!r.unavailable.includes('systematic-debugging'));
});

test('unreadable plugins home → installedStatus unknown, no throw', () => {
  const reg = scanCapabilities({ marketplaceRoot: REPO_ROOT, pluginsHome: path.join(emptyHome, 'does-not-exist'), projectDir: null });
  assert.equal(reg.installedStatus, 'unknown');
});

test('project capabilities are scanned', () => {
  const proj = makeDir();
  try {
    writeFile(proj, '.claude/agents/local-helper.md', '---\nname: local-helper\ndescription: helps\ntools: Read\n---\n## Role\nx');
    const reg = scanCapabilities({ marketplaceRoot: REPO_ROOT, pluginsHome: emptyHome, projectDir: proj });
    const e = findCapability(reg, 'project:local-helper', 'agent');
    assert.equal(e.source, 'project');
    assert.equal(e.location, '.claude/agents/local-helper.md');
  } finally { cleanup(proj); }
});

test('route drops unavailable and reports them', () => {
  const routing = { intents: { demo: { primary: ['anvilos-x:missing', 'anvilos-quality:testing-qa'], specialists: [], agents: ['anvilos-quality:qa-architect'] } } };
  const r = route(bundled(), 'demo', cfg, routing);
  assert.deepEqual(r.primary.map(e => e.qualifiedName), ['anvilos-quality:testing-qa']);
  assert.deepEqual(r.unavailable, ['anvilos-x:missing']);
  assert.equal(r.agents[0].qualifiedName, 'anvilos-quality:qa-architect');
  assert.throws(() => route(bundled(), 'nope', cfg), { code: 'USAGE' });
});

test('every routing.json reference resolves in bundled scan', () => {
  const reg = bundled();
  for (const [intent, spec] of Object.entries(loadData('routing').intents)) {
    const r = route(reg, intent, cfg);
    assert.deepEqual(r.unavailable, [], `intent ${intent}`);
    assert.ok(r.primary.length >= 1, `intent ${intent} has a primary`);
  }
});

test('renderAudit lists kinds and overlaps deterministically', () => {
  const md = renderAudit(bundled());
  assert.match(md, /## Agents/);
  assert.match(md, /anvilos-core:delivery-lead/);
  assert.equal(md, renderAudit(bundled()));
});

test('cli: registry scan --json; registry route defect; registry audit --out file writes markdown', () => {
  const dir = makeDir();
  try {
    const env = { ANVILOS_PLUGINS_HOME: emptyHome };
    const s = runEngine(['registry', 'scan', '--json'], { cwd: dir, env });
    assert.equal(s.status, 0, s.stderr);
    assert.ok(s.json.entries.length > 200);
    const r = runEngine(['registry', 'route', 'defect', '--json'], { cwd: dir, env });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(r.json.primary.length >= 1);
    const a = runEngine(['registry', 'audit', '--out', 'audit.md'], { cwd: dir, env });
    assert.equal(a.status, 0, a.stderr);
    assert.match(readFileSync(path.join(dir, 'audit.md'), 'utf8'), /anvilos:generated:start/);
  } finally { cleanup(dir); }
});
