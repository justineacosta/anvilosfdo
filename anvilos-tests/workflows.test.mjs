// Native workflow modules (0.6.0): run each module body with mock globals and check how it orchestrates.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './helpers/fixture.mjs';

function modules() {
  const out = [];
  for (const plugin of readdirSync(path.join(REPO_ROOT, 'plugins'))) {
    const dir = path.join(REPO_ROOT, 'plugins', plugin, 'workflows');
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) if (f.endsWith('.js')) out.push({ plugin, name: f.replace(/\.js$/, ''), source: readFileSync(path.join(dir, f), 'utf8') });
  }
  return out;
}
const agentNames = () => {
  const names = new Set();
  for (const plugin of readdirSync(path.join(REPO_ROOT, 'plugins'))) {
    const dir = path.join(REPO_ROOT, 'plugins', plugin, 'agents');
    if (existsSync(dir)) for (const f of readdirSync(dir)) names.add(`${plugin}:${f.replace(/\.md$/, '')}`);
  }
  return names;
};

async function run(mod, args) {
  const metaSrc = mod.source.match(/^export const meta = (\{[\s\S]*?\});/)[1];
  const meta = new Function(`return (${metaSrc});`)();
  const body = mod.source.replace(/^export const meta = \{[\s\S]*?\};\s*/, '');
  const calls = [];
  const phases = [];
  const agent = async (prompt, opts = {}) => {
    calls.push({ prompt, opts });
    return { status: 'complete', summary: `${opts.label} ok`, pathsInspected: ['src/a.js'], findings: [], blockers: [] };
  };
  const parallel = async (thunks) => {
    for (const t of thunks) assert.equal(typeof t, 'function', `${mod.name}: parallel() takes thunks, not promises`);
    return Promise.all(thunks.map(t => t()));
  };
  const pipeline = async () => { throw new Error('unused'); };
  const fn = new Function('meta', 'agent', 'parallel', 'pipeline', 'phase', 'log', 'args', `return (async()=>{${body}\n})();`);
  const result = await fn(meta, agent, parallel, pipeline, p => phases.push(p), () => {}, args);
  return { meta, calls, phases, result };
}

test('there are 13 native workflows', () => {
  assert.equal(modules().length, 13);
});

for (const mod of modules()) {
  test(`${mod.plugin}:${mod.name} runs real specialists with the target and a result schema`, async () => {
    const known = agentNames();
    const { meta, calls, phases, result } = await run(mod, { target: 'checkout module', brief: 'Active delivery d1: phase 06' });
    assert.equal(meta.name, mod.name);
    assert.ok(calls.length >= 2, 'at least two agents');
    for (const c of calls) {
      assert.ok(known.has(c.opts.agentType), `${c.opts.label}: agentType ${c.opts.agentType} is a real Anvilos agent`);
      assert.equal(c.opts.schema?.type, 'object', `${c.opts.label}: structured result`);
      assert.match(c.prompt, /Target: checkout module/, `${c.opts.label}: target in the prompt`);
      assert.match(c.prompt, /Active delivery d1/, `${c.opts.label}: delivery brief in the prompt`);
      assert.match(c.prompt, /do not edit files, record Anvilos state, or perform production, destructive or external-write operations/);
      assert.ok(meta.phases.some(p => p.title === c.opts.phase), `${c.opts.label}: phase ${c.opts.phase} declared in meta`);
    }
    assert.deepEqual([...new Set(phases)], meta.phases.map(p => p.title), 'phase() calls match meta.phases in order');
    assert.equal(result.target, 'checkout module');
    assert.equal(result.results.length, calls.filter(c => c.opts.phase === 'Review').length);
  });
}

test('synthesis steps receive every review; map steps feed reviewers', async () => {
  const byName = Object.fromEntries(modules().map(m => [m.name, m]));
  for (const name of ['release-readiness', 'incident-triage', 'seo-site-audit']) {
    const { calls, result } = await run(byName[name], { target: 't' });
    const synth = calls.find(c => c.opts.phase === 'Synthesis');
    for (const r of calls.filter(c => c.opts.phase === 'Review')) assert.ok(synth.prompt.includes(`${r.opts.label} ok`), `${name}: synthesis sees ${r.opts.label}`);
    assert.ok(result.synthesis);
  }
  for (const name of ['brownfield-audit', 'fullstack-integration']) {
    const { calls } = await run(byName[name], { target: 't' });
    assert.equal(calls[0].opts.phase, 'Map');
    for (const r of calls.filter(c => c.opts.phase === 'Review')) assert.match(r.prompt, /codebase-scout ok/, `${name}: ${r.opts.label} gets the map`);
  }
});

test('args.agents and args.include limit which steps run, and skipped steps are reported', async () => {
  const byName = Object.fromEntries(modules().map(m => [m.name, m]));
  const a = await run(byName['quality-gate'], { target: 't', agents: ['code-reviewer'] });
  assert.deepEqual(a.calls.map(c => c.opts.label), ['code-reviewer']);
  assert.deepEqual(a.result.skipped, ['test-engineer', 'accessibility-reviewer', 'security-reviewer']);
  const b = await run(byName['seo-site-audit'], { target: 't', include: ['technical', 'schema'] });
  assert.deepEqual(b.calls.filter(c => c.opts.phase === 'Review').map(c => c.opts.label), ['seo-technical', 'seo-schema']);
  const c = await run(byName['incident-triage'], { target: 't' });
  assert.ok(c.calls.some(x => x.opts.label === 'security-reviewer'), 'conditional steps run by default');
  const d = await run(byName['quality-gate'], { target: 't' });
  assert.match(d.calls.find(x => x.opts.label === 'test-engineer').prompt, /safe, local, read-only checks/);
});
