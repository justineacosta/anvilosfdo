import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, utimesSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { makeRepo, makeDir, cleanup, testCtx, ENGINE_LIB } from '../helpers/fixture.mjs';
import * as store from '../../plugins/anvilos-core/engine/lib/store.mjs';

const sample = {
  id: 'd1', title: 'Sample', request: 'Do the thing', projectId: 'proj',
  classification: { type: 'bug-fix', size: 'small', risk: 'low', greenfield: false, layers: ['backend'] },
  path: 'bug-fix', phases: ['00-intake', '01-discovery'], gates: ['scope', 'release'],
  contractDepth: { required: ['q01', 'q03', 'q07', 'q08'], optional: ['q02', 'q04', 'q05', 'q06', 'q09', 'q10'] },
  autonomy: 3, budgetLimits: { agentDispatches: 15, retriesPerTask: 3, parallelWriters: 3 },
};

function fresh(dir) {
  const ctx = testCtx();
  return store.save(dir, store.newDelivery(sample, ctx), { event: 'saved', by: 'test' }, ctx);
}

test('store rejects traversal ids', () => {
  const dir = makeDir();
  try {
    for (const id of ['../x', 'a/b', 'A B', '', '.hidden', 'CON', 'nul']) {
      assert.throws(() => store.paths(dir, id), { code: 'BAD_ID' }, `id ${JSON.stringify(id)}`);
    }
  } finally { cleanup(dir); }
});

test('save then load round-trips and appends history', () => {
  const dir = makeDir();
  try {
    fresh(dir);
    const loaded = store.load(dir, 'd1');
    assert.equal(loaded.deliveryId, 'd1');
    assert.equal(loaded.schemaVersion, 2);
    assert.equal(loaded.history.length, 2);
    assert.deepEqual(loaded.history.map(h => h.event), ['created', 'saved']);
    assert.deepEqual(loaded.gates, ['scope', 'release']);
    assert.equal(loaded.phase, '00-intake');
  } finally { cleanup(dir); }
});

test('save is atomic: no .tmp files remain and per-delivery .gitignore ignores canvas.html', () => {
  const dir = makeDir();
  try {
    fresh(dir);
    const p = store.paths(dir, 'd1');
    assert.deepEqual(readdirSync(p.dir).filter(f => /\.tmp$/.test(f)), []);
    assert.equal(readFileSync(path.join(p.dir, '.gitignore'), 'utf8').trim(), 'canvas.html');
  } finally { cleanup(dir); }
});

test('load refuses malformed state and preserves file', () => {
  const dir = makeDir();
  try {
    const p = store.paths(dir, 'd1');
    mkdirSync(p.dir, { recursive: true });
    writeFileSync(p.file, '{bad');
    assert.throws(() => store.load(dir, 'd1'), (e) => e.code === 'BAD_STATE' && e.message.includes('delivery.json'));
    assert.equal(readFileSync(p.file, 'utf8'), '{bad');
  } finally { cleanup(dir); }
});

test('load refuses schemaVersion 1 with hint to import-workflow', () => {
  const dir = makeDir();
  try {
    const p = store.paths(dir, 'd1');
    mkdirSync(p.dir, { recursive: true });
    writeFileSync(p.file, JSON.stringify({ schemaVersion: 1, workflowId: 'd1', phases: [] }));
    assert.throws(() => store.load(dir, 'd1'), /import-workflow/);
  } finally { cleanup(dir); }
});

test('save refuses to write invalid state', () => {
  const dir = makeDir();
  try {
    const ctx = testCtx();
    const s = store.newDelivery(sample, ctx);
    s.status = 'done';
    assert.throws(() => store.save(dir, s, { event: 'x', by: 't' }, ctx), { code: 'BAD_STATE' });
    assert.equal(existsSync(store.paths(dir, 'd1').file), false);
  } finally { cleanup(dir); }
});

test('concurrent save is serialized by lock', () => {
  const dir = makeDir();
  try {
    fresh(dir);
    const storeUrl = pathToFileURL(path.join(ENGINE_LIB, 'store.mjs')).href;
    const child = `import(${JSON.stringify(storeUrl)}).then(s=>{try{s.withLock(${JSON.stringify(dir)},'d1',()=>{});process.exit(0)}catch(e){console.error(e.message);process.exit(1)}})`;
    store.withLock(dir, 'd1', () => {
      const r = spawnSync(process.execPath, ['-e', child], { encoding: 'utf8', env: { ...process.env, ANVILOS_LOCK_WAIT_MS: '200' } });
      assert.equal(r.status, 1);
      assert.match(r.stderr, /locked/);
    });
    const r2 = spawnSync(process.execPath, ['-e', child], { encoding: 'utf8' });
    assert.equal(r2.status, 0, r2.stderr);
  } finally { cleanup(dir); }
});

test('stale lock older than 10 minutes is taken over', () => {
  const dir = makeDir();
  try {
    fresh(dir);
    const p = store.paths(dir, 'd1');
    mkdirSync(p.lock);
    writeFileSync(path.join(p.lock, 'owner'), JSON.stringify({ pid: 999999, at: 'long ago', token: 'x' }));
    const old = (Date.now() - 11 * 60 * 1000) / 1000;
    utimesSync(p.lock, old, old);
    assert.equal(store.withLock(dir, 'd1', () => 'ran'), 'ran');
    assert.equal(existsSync(p.lock), false);
  } finally { cleanup(dir); }
});

test('checkpoint copies state to checkpoints/001-<label>.json with gitHead', () => {
  const dir = makeRepo({ 'a.txt': 'a' });
  try {
    fresh(dir);
    const rel = store.checkpoint(dir, 'd1', 'scope approved', testCtx());
    assert.equal(rel, 'checkpoints/001-scope-approved.json');
    const cp = JSON.parse(readFileSync(path.join(store.paths(dir, 'd1').dir, rel), 'utf8'));
    assert.match(cp.gitHead, /^[0-9a-f]{40}$/);
    assert.equal(cp.state.deliveryId, 'd1');
    assert.equal(store.checkpoint(dir, 'd1', 'second', testCtx()), 'checkpoints/002-second.json');
  } finally { cleanup(dir); }
});

test('active pointer set and get', () => {
  const dir = makeDir();
  try {
    assert.equal(store.getActive(dir), null);
    store.setActive(dir, 'd1');
    assert.equal(store.getActive(dir), 'd1');
  } finally { cleanup(dir); }
});

test('loadConfig merges defaults and accepts v0.1.0 example keys', () => {
  const dir = makeDir();
  try {
    assert.equal(store.loadConfig(dir).autonomy, 3);
    const example = JSON.parse(readFileSync(path.join(ENGINE_LIB, '..', '..', '..', '..', 'config', 'anvilos.example.json'), 'utf8'));
    mkdirSync(path.join(dir, '.anvilos'), { recursive: true });
    writeFileSync(path.join(dir, '.anvilos', 'config.json'), JSON.stringify({ ...example, autonomy: 2 }));
    const cfg = store.loadConfig(dir);
    assert.equal(cfg.autonomy, 2);
    assert.deepEqual(cfg.gates.bySize.large, ['scope', 'architecture', 'design', 'implementation', 'release']);
    assert.equal(cfg.budgets.retriesPerTask, 3);
  } finally { cleanup(dir); }
});

test('loadConfig rejects invalid config', () => {
  const dir = makeDir();
  try {
    mkdirSync(path.join(dir, '.anvilos'), { recursive: true });
    writeFileSync(path.join(dir, '.anvilos', 'config.json'), JSON.stringify({ autonomy: 5 }));
    assert.throws(() => store.loadConfig(dir), /Level 5 is not implemented \(roadmap P4\)/);
  } finally { cleanup(dir); }
});

test('listDeliveries returns summaries', () => {
  const dir = makeDir();
  try {
    fresh(dir);
    const list = store.listDeliveries(dir);
    assert.equal(list.length, 1);
    assert.equal(list[0].id, 'd1');
    assert.equal(list[0].status, 'in_progress');
  } finally { cleanup(dir); }
});
