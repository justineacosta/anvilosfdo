import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDir, cleanup, testCtx, writeFile, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { QUESTIONS, answer, contractStatus, missing } from '../../plugins/anvilos-core/engine/lib/contract.mjs';

function delivery(size, layers = []) {
  const classification = { type: 'feature', size, risk: 'medium', greenfield: false, layers };
  const plan = classify(classification, defaultConfig());
  return newDelivery({ id: 'd1', title: 'T', request: 'R', classification, ...plan, autonomy: 3, budgetLimits: { agentDispatches: 40, retriesPerTask: 3, parallelWriters: 3 } }, testCtx());
}

test('QUESTIONS carry the spec titles and outputs', () => {
  assert.equal(QUESTIONS.length, 10);
  assert.deepEqual(QUESTIONS[0], { id: 'q01', title: 'What needs to be delivered?', output: 'Delivery Scope and Requirements Brief', reportFile: 'q01-scope.md' });
  assert.equal(QUESTIONS[9].output, 'Delivery Retrospective and Continuous Improvement Report');
});

test('new delivery: all required questions unanswered', () => {
  const s = delivery('standard');
  assert.deepEqual(missing(s, ['q01', 'q02', 'q03']), ['q01', 'q02', 'q03']);
  const st = contractStatus(s);
  assert.equal(st.length, 10);
  assert.ok(st.every(x => x.status === 'unanswered' && x.required));
});

test('answered requires existing report file (standard) or summary (small)', () => {
  const dir = makeDir();
  try {
    const ctx = testCtx({ projectDir: dir });
    const s = delivery('standard');
    assert.throws(() => answer(s, { q: 'q01', status: 'answered', summary: 'short' }, ctx), { code: 'RULE_CONTRACT' });
    assert.throws(() => answer(s, { q: 'q01', status: 'answered', report: 'reports/q01-scope.md' }, ctx), /does not exist/);
    writeFile(dir, '.anvilos/deliveries/d1/reports/q01-scope.md', '# Scope');
    answer(s, { q: 'q01', status: 'answered', report: 'reports/q01-scope.md' }, ctx);
    assert.equal(s.contract.q01.status, 'answered');
    assert.equal(s.contract.q01.scopeVersion, 1);
    assert.deepEqual(missing(s, ['q01']), []);
    const small = delivery('small');
    answer(small, { q: 'q01', status: 'answered', summary: 'Fix discount rounding in checkout total' }, ctx);
    assert.equal(small.contract.q01.summary, 'Fix discount rounding in checkout total');
  } finally { cleanup(dir); }
});

test('report path cannot escape the delivery directory', () => {
  const dir = makeDir();
  try {
    assert.throws(() => answer(delivery('standard'), { q: 'q01', status: 'answered', report: '../../../etc/passwd' }, testCtx({ projectDir: dir })), { code: 'BAD_PATH' });
  } finally { cleanup(dir); }
});

test('n/a refused for required question, allowed with reason for optional', () => {
  const ctx = testCtx({ projectDir: makeDir() });
  try {
    const small = delivery('small');
    assert.throws(() => answer(small, { q: 'q01', status: 'n/a', reason: 'x' }, ctx), { code: 'RULE_CONTRACT' });
    assert.throws(() => answer(small, { q: 'q02', status: 'n/a' }, ctx), /reason/);
    answer(small, { q: 'q02', status: 'n/a', reason: 'Internal fix; value is self-evident' }, ctx);
    assert.equal(small.contract.q02.status, 'n/a');
  } finally { cleanup(ctx.projectDir); }
});

test('q08 cannot be answered manually', () => {
  assert.throws(() => answer(delivery('small'), { q: 'q08', status: 'answered', summary: 'x' }, testCtx()), /computed from evidence/);
});

test('answers become stale when scope version increments', () => {
  const s = delivery('small');
  answer(s, { q: 'q01', status: 'answered', summary: 'scope' }, testCtx());
  s.scope.currentVersion = 2;
  assert.equal(contractStatus(s).find(x => x.q === 'q01').stale, true);
  assert.deepEqual(missing(s, ['q01']), ['q01']);
});

test('unknown evidence ids are refused', () => {
  assert.throws(() => answer(delivery('small'), { q: 'q01', status: 'answered', summary: 'x', evidence: ['EV-404'] }, testCtx()), /EV-404/);
});

test('cli: contract check and answer', () => {
  const dir = makeDir();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
    const c = runEngine(['contract', 'check', '--json'], { cwd: dir });
    assert.equal(c.status, 0, c.stderr);
    assert.deepEqual(c.json.missing, ['q01', 'q03', 'q07', 'q08']);
    const a = runEngine(['contract', 'answer', 'q01', '--status', 'answered', '--summary', 'Fix rounding'], { cwd: dir });
    assert.equal(a.status, 0, a.stderr);
    assert.equal(readDelivery(dir, 'd1').contract.q01.status, 'answered');
    assert.equal(runEngine(['contract', 'answer', 'q08', '--status', 'answered', '--summary', 'x'], { cwd: dir }).status, 2);
  } finally { cleanup(dir); }
});
