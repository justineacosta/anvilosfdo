// Scenario 12 — Scope change: change requests, impact, approvals, updated requirements, traceability.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, engine, req, task } from './_harness.mjs';

test('scenario 12: an approved CR bumps the scope version, stales approvals and answers, and re-gates implementation', () => {
  const dir = makeRepo({ 'src/app.js': 'x\n' });
  const E = engine(dir);
  try {
    E.ok(['delivery', 'init', 'coupons', '--type', 'feature', '--size', 'standard', '--layers', 'backend']);
    E.ok(['req', 'add'], req('Percentage discounts'));
    E.answerReport('q01');
    E.answerReport('q02');
    E.ok(['approve', 'scope', '--statement', 'Discounts only for now']);
    E.ok(['task', 'add'], task({ requirements: ['REQ-001'] }));
    E.ok(['risk', 'none', '--statement', 'Isolated pricing change behind tests']);
    for (const q of ['q03', 'q04', 'q05', 'q06', 'q07']) E.answerReport(q);
    E.ok(['approve', 'implementation', '--statement', 'Plan approved']);
    assert.equal(E.code(['req', 'add'], req('Coupons')), 2, 'baselined scope needs a CR');
    E.ok(['cr', 'add'], { description: 'Add coupon codes', justification: 'Marketing launch next week', impact: 'pricing module, checkout UI', effort: '2d', risk: 'medium', requirements: [req('Coupon codes reduce the total')] });
    E.ok(['cr', 'approve', 'CR-001', '--statement', 'Yes, add coupons to this delivery']);
    const st = E.json(['status']);
    assert.equal(st.scopeVersion, 2);
    assert.deepEqual(st.gates.filter(g => g.status === 'stale').map(g => g.gate).sort(), ['implementation', 'scope']);
    assert.ok(st.contract.stale.includes('q01'));
    const blocked = E.run(['approve', 'implementation', '--statement', 'go']);
    assert.equal(blocked.status, 2);
    assert.match(blocked.stderr, /scope gate is not approved/);
    E.answerReport('q01');
    E.answerReport('q02');
    E.ok(['approve', 'scope', '--statement', 'Re-approved: discounts and coupons']);
    E.ok(['task', 'add'], task({ title: 'Coupons', ownedPaths: ['src/coupons/**'], requirements: ['REQ-002'] }));
    const [t] = E.json(['req', 'trace', 'REQ-002']);
    assert.deepEqual(t.tasks, ['T-002']);
    assert.equal(E.state('coupons').scope.baselines.length, 2);
  } finally { E.done(); cleanup(dir); }
});
