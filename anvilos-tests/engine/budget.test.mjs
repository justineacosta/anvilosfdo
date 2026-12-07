import test from 'node:test';
import assert from 'node:assert/strict';
import { testCtx, makeDir, cleanup, writeJson, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { recordDispatch, recordEstimate, checkLimits } from '../../plugins/anvilos-core/engine/lib/budget.mjs';

function delivery(limits) {
  const classification = { type: 'feature', size: 'small', risk: 'low', greenfield: false, layers: [] };
  return newDelivery({ id: 'd1', title: 'T', request: 'R', classification, ...classify(classification, defaultConfig()), autonomy: 3, budgetLimits: { agentDispatches: 2, retriesPerTask: 1, parallelWriters: 3, ...limits } }, testCtx());
}

test('dispatch counting and limit check', () => {
  const ctx = testCtx();
  const s = delivery();
  recordDispatch(s, { agent: 'a' }, ctx);
  recordDispatch(s, { agent: 'a' }, ctx);
  assert.equal(checkLimits(s).breached, false);
  recordDispatch(s, { agent: 'b', task: 'T-001' }, ctx);
  const c = checkLimits(s);
  assert.equal(c.breached, true);
  assert.match(c.reasons[0], /agent dispatches 3 > 2/);
  assert.equal(s.budget.used.byAgent.a, 2);
});

test('estimates breach optional token and cost limits', () => {
  const ctx = testCtx();
  const s = delivery({ estimatedTokens: 1000 });
  recordEstimate(s, { tokens: 600 }, ctx);
  assert.equal(checkLimits(s).breached, false);
  recordEstimate(s, { tokens: 600, costUsd: 0.5 }, ctx);
  assert.equal(checkLimits(s).breached, true);
  assert.equal(s.budget.used.estimatedCostUsd, 0.5);
});

test('dispatch over limit pauses delivery and cli exits 3', () => {
  const dir = makeDir();
  try {
    writeJson(dir, '.anvilos/config.json', { budgets: { small: { agentDispatches: 2 } } });
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
    assert.equal(runEngine(['budget', 'dispatch', '--agent', 'x'], { cwd: dir }).status, 0);
    assert.equal(runEngine(['budget', 'dispatch', '--agent', 'x'], { cwd: dir }).status, 0);
    const r = runEngine(['budget', 'dispatch', '--agent', 'x'], { cwd: dir });
    assert.equal(r.status, 3);
    assert.match(r.stderr, /paused/);
    const s = readDelivery(dir, 'd1');
    assert.equal(s.status, 'paused');
    assert.ok(s.history.some(h => h.event === 'budget.breached'));
    assert.equal(runEngine(['budget', 'dispatch', '--agent', 'x'], { cwd: dir }).status, 2);
  } finally { cleanup(dir); }
});

test('retry beyond retriesPerTask pauses', () => {
  const dir = makeDir();
  try {
    writeJson(dir, '.anvilos/config.json', { budgets: { retriesPerTask: 1 } });
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
    writeJson(dir, 't.json', { title: 'Fix', owner: 'x', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: ['npm test'] });
    runEngine(['task', 'add', '--input', 't.json'], { cwd: dir });
    for (let i = 0; i < 2; i++) {
      assert.equal(runEngine(['task', 'start', 'T-001'], { cwd: dir }).status, 0);
      assert.equal(runEngine(['task', 'fail', 'T-001', '--reason', 'red'], { cwd: dir }).status, 0);
    }
    const r = runEngine(['task', 'start', 'T-001'], { cwd: dir });
    assert.equal(r.status, 3);
    const s = readDelivery(dir, 'd1');
    assert.equal(s.status, 'paused');
    assert.equal(s.tasks[0].status, 'failed');
  } finally { cleanup(dir); }
});
