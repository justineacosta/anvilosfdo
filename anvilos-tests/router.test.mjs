import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './helpers/fixture.mjs';

// "use anvilos" and similar phrases must lead to exactly one skill, the anvilos-core router.
const ROUTER = 'plugins/anvilos-core/skills/anvilos/SKILL.md';
const PHRASES = ['use anvilos', 'with anvilos', 'run anvilos', 'anvilos help'];

const read = (rel) => readFileSync(path.join(REPO_ROOT, rel), 'utf8');
function description(md) {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(md)?.[1] || '';
  const lines = fm.split(/\r?\n/);
  const at = lines.findIndex(l => /^description:/.test(l));
  if (at < 0) return '';
  const first = lines[at].replace(/^description:\s*(>-?|\|-?)?\s*/, '');
  const rest = [];
  for (const l of lines.slice(at + 1)) { if (/^\S/.test(l)) break; rest.push(l.trim()); }
  return [first, ...rest].join(' ').replace(/\s+/g, ' ').trim();
}
function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (p.endsWith('SKILL.md') || /[\\/]commands[\\/][^\\/]+\.md$/.test(p)) out.push(p);
  }
  return out;
}

test('router description carries every trigger phrase', () => {
  const d = description(read(ROUTER)).toLowerCase();
  for (const p of PHRASES) assert.ok(d.includes(p), `router description includes "${p}"`);
  assert.match(d, /delivery-orchestrator/, 'router description says it hands deliveries to the orchestrator');
});

test('no other skill or command claims the router trigger phrases', () => {
  const router = path.join(REPO_ROOT, ROUTER);
  for (const f of walk(path.join(REPO_ROOT, 'plugins'))) {
    if (f === router) continue;
    const d = description(readFileSync(f, 'utf8')).toLowerCase();
    for (const p of PHRASES) assert.ok(!d.includes(p), `${path.relative(REPO_ROOT, f)} must not claim "${p}" (the router owns it)`);
  }
});

test('router handles a bare request: checks for an active delivery and offers a menu of real commands', () => {
  const md = read(ROUTER);
  assert.match(md, /## Bare requests/);
  assert.match(md, /status --brief/, 'checks for an active delivery through the engine');
  assert.match(md, /recover reconcile|\/anvilos-core:resume/, 'offers resume for an active delivery');
  const cmds = [...new Set([...md.matchAll(/\/anvilos-core:([a-z-]+)/g)].map(m => m[1]))];
  for (const c of ['delivery', 'plan', 'status', 'resume']) assert.ok(cmds.includes(c), `menu lists /anvilos-core:${c}`);
  for (const c of cmds) assert.ok(existsSync(path.join(REPO_ROOT, 'plugins/anvilos-core/commands', `${c}.md`)), `/anvilos-core:${c} exists`);
  assert.match(md, /use anvilos to/i, 'explains the "use anvilos to <task>" hand-off');
});
