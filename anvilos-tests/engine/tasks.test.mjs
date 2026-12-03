import test from 'node:test';
import assert from 'node:assert/strict';
import { testCtx, makeDir, cleanup, writeJson, writeFile, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { addTask, updateTask, validateGraph, readyTasks, batches, criticalPath, startTask, submitTask, completeTask, failTask, blockTask } from '../../plugins/anvilos-core/engine/lib/tasks.mjs';

function delivery({ autonomy = 3, parallelWriters = 3 } = {}) {
  const classification = { type: 'feature', size: 'standard', risk: 'medium', greenfield: false, layers: [] };
  return newDelivery({ id: 'd1', title: 'T', request: 'R', classification, ...classify(classification, defaultConfig()), autonomy, budgetLimits: { agentDispatches: 40, retriesPerTask: 2, parallelWriters } }, testCtx());
}
const impl = (over = {}) => ({ title: 'Do', owner: 'anvilos-engineering:backend-engineer', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['works'], verification: ['npm test'], ...over });

test('addTask validates required fields and increments planVersion', () => {
  const ctx = testCtx();
  const s = delivery();
  assert.throws(() => addTask(s, { title: 'x' }, ctx), { code: 'USAGE' });
  assert.throws(() => addTask(s, impl({ verification: [] }), ctx), /verification/);
  addTask(s, { title: 'Research', owner: 'anvilos-core:codebase-scout', kind: 'analysis', acceptance: ['notes'], verification: [] }, ctx);
  addTask(s, impl(), ctx);
  assert.deepEqual(s.tasks.map(t => t.id), ['T-001', 'T-002']);
  assert.equal(s.tasks[1].status, 'pending');
  assert.equal(s.tasks[1].isolation, 'none');
  assert.equal(s.planVersion, 2);
  updateTask(s, 'T-002', { title: 'Renamed' }, ctx);
  assert.equal(s.planVersion, 3);
  assert.throws(() => updateTask(s, 'T-002', { status: 'done' }, ctx), /status/);
});

test('cycle and missing dependency reported', () => {
  const ctx = testCtx();
  const s = delivery();
  addTask(s, impl({ dependsOn: ['T-002'] }), ctx);
  addTask(s, impl({ dependsOn: ['T-001', 'T-009'] }), ctx);
  const g = validateGraph(s);
  assert.equal(g.cycles.length, 1);
  assert.deepEqual([...g.cycles[0]].sort(), ['T-001', 'T-002']);
  assert.deepEqual(g.missing, [{ task: 'T-002', dep: 'T-009' }]);
});

test('batches and critical path', () => {
  const ctx = testCtx();
  const s = delivery();
  addTask(s, impl({ title: 'A' }), ctx);
  addTask(s, impl({ title: 'B', dependsOn: ['T-001'] }), ctx);
  addTask(s, impl({ title: 'C', dependsOn: ['T-001'] }), ctx);
  addTask(s, impl({ title: 'D', dependsOn: ['T-002', 'T-003'] }), ctx);
  assert.deepEqual(batches(s), [['T-001'], ['T-002', 'T-003'], ['T-004']]);
  assert.equal(criticalPath(s).length, 3);
  assert.deepEqual(readyTasks(s).map(t => t.id), ['T-001']);
});

test('start refused when dependency not done', () => {
  const ctx = testCtx();
  const s = delivery();
  addTask(s, impl({ ownedPaths: ['a/**'] }), ctx);
  addTask(s, impl({ ownedPaths: ['b/**'], dependsOn: ['T-001'] }), ctx);
  assert.throws(() => startTask(s, 'T-002', {}, ctx), (e) => e.code === 'RULE_TASK' && /T-001/.test(e.message));
});

test('start refused on overlapping ownedPaths with active task unless both worktree', () => {
  const ctx = testCtx();
  const s = delivery();
  addTask(s, impl({ ownedPaths: ['src/**'] }), ctx);
  addTask(s, impl({ ownedPaths: ['src/api/**'] }), ctx);
  startTask(s, 'T-001', {}, ctx);
  assert.throws(() => startTask(s, 'T-002', {}, ctx), /overlap/);
  const s2 = delivery();
  addTask(s2, impl({ ownedPaths: ['src/**'] }), ctx);
  addTask(s2, impl({ ownedPaths: ['src/api/**'] }), ctx);
  startTask(s2, 'T-001', { isolation: 'worktree' }, ctx);
  startTask(s2, 'T-002', { isolation: 'worktree' }, ctx);
  assert.equal(s2.tasks[1].status, 'in_progress');
});

test('parallel writer limit enforced', () => {
  const ctx = testCtx();
  const s = delivery({ parallelWriters: 1 });
  addTask(s, impl({ ownedPaths: ['a/**'] }), ctx);
  addTask(s, impl({ ownedPaths: ['b/**'] }), ctx);
  startTask(s, 'T-001', {}, ctx);
  assert.throws(() => startTask(s, 'T-002', {}, ctx), /parallel writers/);
});

test('autonomy 1 refuses implementation start; autonomy 2 allows analysis only', () => {
  const ctx = testCtx();
  for (const autonomy of [1, 2]) {
    const s = delivery({ autonomy });
    addTask(s, impl(), ctx);
    addTask(s, { title: 'Look', owner: 'anvilos-core:codebase-scout', kind: 'analysis', acceptance: ['x'], verification: [] }, ctx);
    assert.throws(() => startTask(s, 'T-001', {}, ctx), /autonomy/);
    startTask(s, 'T-002', {}, ctx);
  }
  const s2 = delivery({ autonomy: 2 });
  addTask(s2, { title: 'Design', owner: 'anvilos-engineering:system-architect', kind: 'design', acceptance: ['x'], verification: [] }, ctx);
  startTask(s2, 'T-001', {}, ctx);
  const s1 = delivery({ autonomy: 1 });
  addTask(s1, { title: 'Design', owner: 'anvilos-engineering:system-architect', kind: 'design', acceptance: ['x'], verification: [] }, ctx);
  assert.throws(() => startTask(s1, 'T-001', {}, ctx), /autonomy/);
});

test('start refused while delivery paused', () => {
  const ctx = testCtx();
  const s = delivery();
  addTask(s, impl(), ctx);
  s.status = 'paused';
  assert.throws(() => startTask(s, 'T-001', {}, ctx), /paused/);
});

test('submit flags out-of-scope changed files as issues and moves to review', () => {
  const ctx = testCtx();
  const s = delivery();
  addTask(s, impl({ ownedPaths: ['src/checkout/**'] }), ctx);
  startTask(s, 'T-001', {}, ctx);
  submitTask(s, 'T-001', { agent: 'anvilos-engineering:backend-engineer', status: 'complete', summary: 'done', filesChanged: ['src/checkout/total.js', 'src/auth/login.js'] }, ctx);
  assert.equal(s.tasks[0].status, 'review');
  assert.deepEqual(s.tasks[0].result.outOfScope, ['src/auth/login.js']);
  assert.ok(s.issues.some(i => i.includes('src/auth/login.js')));
});

test('complete requires review; fail and block transitions; restart of failed counts retries', () => {
  const ctx = testCtx();
  const s = delivery();
  addTask(s, impl(), ctx);
  assert.throws(() => completeTask(s, 'T-001', ctx), /review/);
  startTask(s, 'T-001', {}, ctx);
  failTask(s, 'T-001', 'tests failed', ctx);
  assert.equal(s.tasks[0].status, 'failed');
  startTask(s, 'T-001', {}, ctx);
  assert.equal(s.tasks[0].retries, 1);
  blockTask(s, 'T-001', 'waiting on API key', ctx);
  assert.equal(s.tasks[0].status, 'blocked');
  assert.ok(s.issues.some(i => i.includes('waiting on API key')));
});

test('cli: task add/start/submit/next/plan', () => {
  const dir = makeDir();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'feature', '--size', 'standard'], { cwd: dir });
    writeJson(dir, 't1.json', impl({ title: 'A', ownedPaths: ['src/a/**'] }));
    writeJson(dir, 't2.json', impl({ title: 'B', ownedPaths: ['src/b/**'], dependsOn: ['T-001'] }));
    assert.equal(runEngine(['task', 'add', '--input', 't1.json'], { cwd: dir }).status, 0);
    assert.equal(runEngine(['task', 'add', '--input', '-'], { cwd: dir, input: JSON.stringify(impl({ title: 'B', ownedPaths: ['src/b/**'], dependsOn: ['T-001'] })) }).status, 0);
    const n = runEngine(['task', 'next', '--json'], { cwd: dir });
    assert.deepEqual(n.json.ready.map(t => t.id), ['T-001']);
    const p = runEngine(['task', 'plan', '--json'], { cwd: dir });
    assert.deepEqual(p.json.batches, [['T-001'], ['T-002']]);
    assert.equal(runEngine(['task', 'start', 'T-002'], { cwd: dir }).status, 2);
    assert.equal(runEngine(['task', 'start', 'T-001'], { cwd: dir }).status, 0);
    writeFile(dir, 'r.json', JSON.stringify({ agent: 'x', status: 'complete', filesChanged: ['src/a/x.js'] }));
    assert.equal(runEngine(['task', 'submit', 'T-001', '--result', 'r.json'], { cwd: dir }).status, 0);
    assert.equal(readDelivery(dir, 'd1').tasks[0].status, 'review');
  } finally { cleanup(dir); }
});
