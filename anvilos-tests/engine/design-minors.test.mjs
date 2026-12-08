// Regression tests for the deferred minor findings on the Claude Design handoff (M1, M4–M9).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, writeFileSync, mkdirSync, symlinkSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { testCtx, makeDir, makeRepo, cleanup, writeFile, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { makeSnapshot, sha256 } from '../helpers/design.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { addChangeRequest, approveChangeRequest } from '../../plugins/anvilos-core/engine/lib/requirements.mjs';
import { parseScreen, verifySnapshot, loadSnapshot, readManifest, diffSnapshots, importDesign, recordDesignDiff, acceptDesign, declineDesign, designBaseline } from '../../plugins/anvilos-core/engine/lib/design.mjs';

const withDir = (fn) => { const d = makeDir(); try { return fn(d); } finally { cleanup(d); } };
const engineEnv = () => {
  const dir = makeRepo({});
  const E = (a) => runEngine(a, { cwd: dir });
  E(['delivery', 'init', 'd1', '--type', 'feature', '--size', 'standard', '--layers', 'frontend']);
  return { dir, E };
};

// ---- M1: a --screens typo stores nothing ----
test('M1: design import with an unknown --screens name exits 1 and stores no snapshot', () => {
  const { dir, E } = engineEnv();
  const src = makeSnapshot(makeDir());
  try {
    const r = E(['design', 'import', src, '--screens', 'Nope']);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no screen named 'Nope'/);
    assert.equal(existsSync(path.join(dir, '.anvilos/deliveries/d1/design/snapshots')), false);
  } finally { cleanup(dir); cleanup(src); }
});

// ---- M7: broken JSON gives clear answers ----
test('M7: a BOM-prefixed canvas.json loads; a malformed one is a clear refusal, not a stack trace', () => withDir((d) => {
  makeSnapshot(d, { mutate: f => { f['project/canvas.json'] = '﻿' + f['project/canvas.json']; } });
  assert.equal(loadSnapshot(d).canvas.title, 'Acme Bookings');
  const { dir, E } = engineEnv();
  const bad = makeSnapshot(makeDir(), { mutate: f => { f['project/canvas.json'] = '{ not json'; } });
  try {
    const r = E(['design', 'import', bad]);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /project\/canvas\.json is not valid JSON/);
    assert.doesNotMatch(r.stderr, /unexpected error|at .*\.mjs/);
  } finally { cleanup(dir); cleanup(bad); }
}));

test('M7: unreadable tokens.json imports with a clear warning; tokens refuses with that reason', () => {
  const { E, dir } = engineEnv();
  const src = makeSnapshot(makeDir(), { mutate: f => { f['project/ds/acme/tokens.json'] = '{ broken'; } });
  try {
    assert.equal(E(['design', 'import', src]).status, 0);
    assert.match(E(['design', 'inventory']).stdout, /acme \(tokens unreadable/);
    assert.match(E(['design', 'status']).stdout, /tokens unreadable/);
    const t = E(['design', 'tokens', '--format', 'css']);
    assert.equal(t.status, 1);
    assert.match(t.stderr, /tokens\.json is not valid JSON/);
    assert.doesNotMatch(t.stderr, /no design system tokens/);
  } finally { cleanup(dir); cleanup(src); }
});

// ---- M8: canvas link must be https ----
test('M8: a manifest source url that is not https is refused', () => withDir((d) => {
  makeSnapshot(d, { manifest: m => { m.source.url = 'javascript:alert(1)'; } });
  assert.throws(() => readManifest(d), e => e.code === 'RULE_DESIGN' && /https/.test(e.message));
}));

// ---- M5: parser ignores markup inside scripts; regions skip empty elements ----
test('M5: markup inside <script> in screen content is not parsed; <br> and <img> are not regions', () => {
  const s = parseScreen('S.dc.html', `<x-dc><div><script>var s='<div>'; var t='</span>';</script><br><img src="x.png"><section><h2>Area</h2></section></div></x-dc>`);
  assert.deepEqual(s.errors, []);
  assert.deepEqual(s.regions.map(r => r.tag), ['section']);
  assert.equal(s.regions[0].heading, 'Area');
});

// ---- M6: sizes checked before reading; symlinked files and folders refused ----
test('M6: the byte limit is checked from file sizes', () => withDir((d) => {
  makeSnapshot(d, { extra: { 'project/Big.dc.html': '<x-dc>' + 'x'.repeat(5000) + '</x-dc>' } });
  assert.throws(() => verifySnapshot(d, { maxBytes: 4000 }), e => e.code === 'RULE_DESIGN' && /larger than 4000 bytes/.test(e.message));
  assert.ok(verifySnapshot(d).bytes > 5000);
}));

test('M6: a snapshot reached through a symlinked folder is refused', (t) => withDir((d) => {
  const outside = makeDir();
  try {
    makeSnapshot(d);
    writeFileSync(path.join(outside, 'Secret.dc.html'), '<x-dc>outside</x-dc>');
    try { symlinkSync(outside, path.join(d, 'project', 'linked'), 'junction'); } catch { t.skip('cannot create links here'); return; }
    const m = JSON.parse(readFileSync(path.join(d, 'manifest.json'), 'utf8'));
    m.files.push({ path: 'project/linked/Secret.dc.html', sha256: sha256('<x-dc>outside</x-dc>'), size: 20 });
    writeFileSync(path.join(d, 'manifest.json'), JSON.stringify(m));
    assert.throws(() => verifySnapshot(d), e => e.code === 'RULE_DESIGN' && /symbolic link|link/.test(e.message));
  } finally { cleanup(outside); }
}));

// ---- shared state setup for M9 and M4 ----
function setup() {
  const dir = makeDir();
  const ctx = testCtx({ projectDir: dir });
  const classification = { type: 'feature', size: 'standard', risk: 'medium', greenfield: false, layers: ['frontend'] };
  const s = newDelivery({ id: 'd1', title: 'T', request: 'R', classification, ...classify(classification, defaultConfig()), autonomy: 3, budgetLimits: { agentDispatches: 40, retriesPerTask: 3, parallelWriters: 3 } }, ctx);
  const dirs = [dir];
  const snap = (mutate) => { const d = makeSnapshot(makeDir(), { mutate }); dirs.push(d); return loadSnapshot(d); };
  let current = snap();
  importDesign(s, { snapshotId: '001', snapshot: current, manifest: current.manifest }, ctx);
  const loaded = new Map([['001', current]]);
  const diff = (id, observed) => {
    const base = designBaseline(s, loaded.get(s.design.current.snapshotId));
    const d = diffSnapshots(base, observed, s.design.declined);
    recordDesignDiff(s, { snapshotId: id, snapshot: observed, diff: d }, ctx);
    loaded.set(id, observed);
    return d;
  };
  const accept = (id) => { addChangeRequest(s, { description: 'canvas', justification: 'changed', designSnapshot: id }, ctx); const c = s.changeRequests.at(-1); approveChangeRequest(s, c.id, 'Yes', ctx); acceptDesign(s, id, c.id, ctx); };
  return { s, ctx, snap, diff, accept, done: () => dirs.forEach(cleanup) };
}
const canvasEdit = (fn) => (f) => { const c = JSON.parse(f['project/canvas.json']); fn(c); f['project/canvas.json'] = JSON.stringify(c); };

test('M9: a screen size, page or interactive change is a layout change; order and titles are informational', () => {
  const e = setup();
  try {
    const sized = e.diff('002', e.snap(canvasEdit(c => { c.boards['Phone.dc.html'].w = 430; })));
    assert.equal(sized.screens.find(x => x.path === 'Phone.dc.html').kind, 'layout');
    declineDesign(e.s, '002', 'Keep 390', e.ctx);
    const inter = e.diff('003', e.snap(canvasEdit(c => { c.boards['Detail.dc.html'].is_interactive = true; })));
    assert.equal(inter.screens.find(x => x.path === 'Detail.dc.html').kind, 'layout');
    assert.equal(inter.screens.find(x => x.path === 'Phone.dc.html').kind, 'unchanged', 'the declined size is not raised again');
    declineDesign(e.s, '003', 'Not interactive', e.ctx);
    const order = e.diff('004', e.snap(canvasEdit(c => { c.order = ['Phone.dc.html', 'Home.dc.html', 'Detail.dc.html']; c.boards['Home.dc.html'].title = 'Start'; })));
    assert.equal(order.changed, 0);
    assert.equal(order.canvas.orderChanged, true);
    assert.deepEqual(order.canvas.titles, [{ path: 'Home.dc.html', from: 'Home', to: 'Start' }]);
    assert.equal(e.s.design.changes.filter(c => c.status === 'pending').length, 0);
  } finally { e.done(); }
});

test('M4: a screen removed and later re-added is followed again with its artifact restored', () => {
  const e = setup();
  try {
    e.diff('002', e.snap(f => { f['project/Phone.dc.html'] = null; }));
    e.accept('002');
    const phone = () => e.s.design.screens.find(x => x.path === 'Phone.dc.html');
    assert.equal(phone().retired, true);
    const back = e.diff('003', e.snap());
    assert.equal(back.screens.find(x => x.path === 'Phone.dc.html').kind, 'added');
    e.accept('003');
    assert.equal(phone().retired, false);
    assert.equal(phone().snapshot, '003');
    const art = e.s.artifacts.find(a => a.id === phone().artifact);
    assert.equal(art.retired, false);
    assert.match(art.path, /snapshots\/003\/project\/Phone\.dc\.html$/);
  } finally { e.done(); }
});
