import test from 'node:test';
import assert from 'node:assert/strict';
import { testCtx, makeDir, cleanup, writeJson, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { addRisk, updateRisk, riskSummary, recordNoMaterialRisks, severityOf } from '../../plugins/anvilos-core/engine/lib/risks.mjs';

function delivery() {
  const classification = { type: 'feature', size: 'standard', risk: 'medium', greenfield: false, layers: [] };
  return newDelivery({ id: 'd1', title: 'T', request: 'R', classification, ...classify(classification, defaultConfig()), autonomy: 3, budgetLimits: { agentDispatches: 40, retriesPerTask: 3, parallelWriters: 3 } }, testCtx());
}
const risk = (over = {}) => ({ title: 'Discount rounding regresses invoices', category: 'data-integrity', probability: 3, impact: 4, owner: 'backend', mitigation: 'Property tests on totals', contingency: 'Revert release', ...over });

test('risk severity computed from probability × impact', () => {
  assert.equal(severityOf(3, 5), 'critical');
  assert.equal(severityOf(2, 5), 'high');
  assert.equal(severityOf(1, 5), 'medium');
  assert.equal(severityOf(1, 4), 'low');
});

test('addRisk validates and summary flags unmitigated high/critical', () => {
  const ctx = testCtx();
  const s = delivery();
  assert.throws(() => addRisk(s, risk({ probability: 9 }), ctx), /probability/);
  addRisk(s, risk(), ctx);
  addRisk(s, risk({ title: 'No rollback for migration', probability: 3, impact: 5, mitigation: '' }), ctx);
  const sum = riskSummary(s);
  assert.equal(sum.open, 2);
  assert.equal(sum.bySeverity.high, 1);
  assert.equal(sum.bySeverity.critical, 1);
  assert.deepEqual(sum.unmitigatedHighOrCritical, ['RISK-002']);
  updateRisk(s, 'RISK-002', { mitigation: 'Backup and restore rehearsal', status: 'mitigated' }, ctx);
  assert.deepEqual(riskSummary(s).unmitigatedHighOrCritical, []);
  assert.ok(s.risks[1].reassessedAt);
  assert.throws(() => updateRisk(s, 'RISK-002', { id: 'X' }, ctx), /cannot be updated/);
});

test('no material risks statement recorded', () => {
  const s = delivery();
  assert.throws(() => recordNoMaterialRisks(s, '', testCtx()), { code: 'USAGE' });
  recordNoMaterialRisks(s, 'Copy change only', testCtx());
  assert.equal(s.noMaterialRisks.statement, 'Copy change only');
});

test('cli: risk add/list/update/none', () => {
  const dir = makeDir();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'feature', '--size', 'standard'], { cwd: dir });
    writeJson(dir, 'r.json', risk());
    assert.equal(runEngine(['risk', 'add', '--input', 'r.json'], { cwd: dir }).status, 0);
    writeJson(dir, 'u.json', { status: 'accepted' });
    assert.equal(runEngine(['risk', 'update', 'RISK-001', '--input', 'u.json'], { cwd: dir }).status, 0);
    assert.equal(runEngine(['risk', 'list', '--json'], { cwd: dir }).json.risks[0].status, 'accepted');
    assert.equal(runEngine(['risk', 'none', '--statement', 'trivial'], { cwd: dir }).status, 0);
    assert.equal(readDelivery(dir, 'd1').noMaterialRisks.statement, 'trivial');
  } finally { cleanup(dir); }
});
