import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { makeRepo, makeDir, cleanup, runEngine, readDelivery, writeFile } from '../helpers/fixture.mjs';
import { makeSnapshot } from '../helpers/design.mjs';

const INIT = ['delivery', 'init', 'd1', '--title', 'Acme', '--request', 'Build the Acme screens', '--type', 'feature', '--size', 'standard', '--risk', 'medium', '--layers', 'frontend'];

function env() {
  const dir = makeRepo({ 'package.json': '{"name":"app","scripts":{"test":"node -e 0"}}' });
  const src = makeSnapshot(makeDir());
  const E = (args, opts = {}) => runEngine(args, { cwd: dir, ...opts });
  assert.equal(E(INIT).status, 0);
  return { dir, src, E, done: () => { cleanup(dir); cleanup(src); } };
}
const homeEdited = () => makeSnapshot(makeDir(), { mutate: f => { f['project/Home.dc.html'] = f['project/Home.dc.html'].replace('gap: 24px', 'gap: 32px'); } });

test('design import registers screens and requires the design gate', () => {
  const { dir, src, E, done } = env();
  try {
    const r = E(['design', 'import', src]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Imported 3 screen\(s\) from "Acme Bookings" \(snapshot 001\)\. Design gate now required/);
    const s = readDelivery(dir, 'd1');
    assert.ok(s.gates.includes('design'));
    assert.equal(s.artifacts.filter(a => a.type === 'design-mockup').length, 3);
    assert.ok(existsSync(path.join(dir, '.anvilos/deliveries/d1/design/snapshots/001/project/Home.dc.html')));
    const again = E(['design', 'import', src]);
    assert.equal(again.status, 2);
    assert.match(again.stderr, /design diff/);
    assert.equal(existsSync(path.join(dir, '.anvilos/deliveries/d1/design/snapshots/002')), false, 'refused import stores nothing');
    assert.equal(E(['design', 'status', '--json']).json.screens, 3);
  } finally { done(); }
});

test('design import --screens hands off a subset; unknown screen is a usage error', () => {
  const { dir, src, E, done } = env();
  try {
    assert.equal(E(['design', 'import', src, '--screens', 'Nope']).status, 1);
    assert.equal(E(['design', 'import', src, '--screens', 'Home,Phone']).status, 0);
    assert.deepEqual(readDelivery(dir, 'd1').design.screens.map(s => s.path), ['Home.dc.html', 'Phone.dc.html']);
  } finally { done(); }
});

test('design tokens --out refuses overwrite and outside paths', () => {
  const { dir, src, E, done } = env();
  try {
    E(['design', 'import', src]);
    const css = E(['design', 'tokens', '--format', 'css']);
    assert.equal(css.status, 0, css.stderr);
    assert.match(css.stdout, /--color-primary: #cc785c;/);
    assert.equal(E(['design', 'tokens', '--format', 'css', '--out', 'src/theme/tokens.css']).status, 0);
    assert.ok(readFileSync(path.join(dir, 'src/theme/tokens.css'), 'utf8').includes('[data-theme="dark"]'));
    assert.equal(E(['design', 'tokens', '--format', 'css', '--out', 'src/theme/tokens.css']).status, 1);
    assert.equal(E(['design', 'tokens', '--format', 'css', '--out', '../outside.css']).status, 1);
  } finally { done(); }
});

test('design checklist --write creates the report', () => {
  const { dir, src, E, done } = env();
  try {
    E(['design', 'import', src]);
    const r = E(['design', 'checklist', 'Home', '--write']);
    assert.equal(r.status, 0, r.stderr);
    const md = readFileSync(path.join(dir, '.anvilos/deliveries/d1/reports/design-checklist-Home.md'), 'utf8');
    assert.match(md, /C-Home-01/);
    assert.match(md, /FIXTURE#artboard-Home/);
  } finally { done(); }
});

test('design diff with no change records a check and writes no CR draft', () => {
  const { dir, src, E, done } = env();
  try {
    E(['design', 'import', src]);
    const r = E(['design', 'diff', src, '--json']);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.json.changed, 0);
    assert.equal(readDelivery(dir, 'd1').design.checks.length, 1);
    assert.equal(existsSync(path.join(dir, '.anvilos/deliveries/d1/reports/design-cr-draft.json')), false);
  } finally { done(); }
});

test('design diff after an edit writes a CR draft; status shows the pending change; accept needs an approved CR', () => {
  const { dir, src, E, done } = env();
  const obs = homeEdited();
  try {
    E(['design', 'import', src]);
    const d = E(['design', 'diff', obs, '--json']);
    assert.equal(d.status, 0, d.stderr);
    assert.equal(d.json.changed, 1);
    assert.equal(d.json.snapshot, '002');
    const draft = JSON.parse(readFileSync(path.join(dir, '.anvilos/deliveries/d1/reports/design-cr-draft.json'), 'utf8'));
    assert.equal(draft.snapshot, '002');
    assert.match(draft.impact, /Home\.dc\.html \(style\)/);
    assert.match(E(['design', 'status']).stdout, /1 pending change/);
    assert.match(E(['status', '--brief']).stdout, /Design: Acme Bookings · 3 screens · 1 pending change/);
    assert.equal(E(['design', 'accept', '002']).status, 1);
    writeFile(dir, 'cr.json', JSON.stringify({ description: draft.description, justification: draft.justification, impact: draft.impact }));
    assert.equal(E(['cr', 'add', '--input', 'cr.json']).status, 0);
    assert.equal(E(['design', 'accept', '002', '--cr', 'CR-001']).status, 2);
    assert.equal(E(['cr', 'approve', 'CR-001', '--statement', 'Yes, take the new spacing']).status, 0);
    const a = E(['design', 'accept', '002', '--cr', 'CR-001']);
    assert.equal(a.status, 0, a.stderr);
    assert.equal(readDelivery(dir, 'd1').design.current.snapshotId, '002');
  } finally { done(); cleanup(obs); }
});

test('design decline requires --statement', () => {
  const { dir, src, E, done } = env();
  const obs = homeEdited();
  try {
    E(['design', 'import', src]);
    E(['design', 'diff', obs]);
    assert.equal(E(['design', 'decline', '002']).status, 1);
    assert.equal(E(['design', 'decline', '002', '--statement', 'Keep the current design']).status, 0);
    assert.equal(readDelivery(dir, 'd1').design.changes[0].status, 'declined');
  } finally { done(); cleanup(obs); }
});

test('design link connects a screen to tasks', () => {
  const { dir, src, E, done } = env();
  try {
    E(['design', 'import', src]);
    writeFile(dir, 't.json', JSON.stringify({ title: 'Build Home', owner: 'anvilos-engineering:frontend-engineer', kind: 'implementation', ownedPaths: ['src/home/**'], acceptance: ['C-Home-01'], verification: ['npm test'] }));
    assert.equal(E(['task', 'add', '--input', 't.json']).status, 0);
    assert.equal(E(['design', 'link', 'Home', '--tasks', 'T-001']).status, 0);
    assert.deepEqual(readDelivery(dir, 'd1').design.screens[0].tasks, ['T-001']);
    assert.equal(E(['design', 'link', 'Home', '--tasks', 'T-999']).status, 1);
  } finally { done(); }
});

test('inventory without a design system says so; tokens exits 1', () => {
  const { dir, E, done } = env();
  const bare = makeSnapshot(makeDir(), { mutate: f => { for (const k of Object.keys(f)) if (k.startsWith('project/ds/')) f[k] = null; } });
  try {
    assert.equal(E(['design', 'import', bare]).status, 0);
    const inv = E(['design', 'inventory']);
    assert.equal(inv.status, 0, inv.stderr);
    assert.match(inv.stdout, /no design system/);
    assert.match(inv.stdout, /Home\.dc\.html/);
    const t = E(['design', 'tokens', '--format', 'css']);
    assert.equal(t.status, 1);
    assert.match(t.stderr, /no design system tokens/);
  } finally { done(); cleanup(bare); }
});
