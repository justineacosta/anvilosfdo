// Scenario 03 — Bug investigation: reproduction, root cause, remediation, verification, documentation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, engine, req, task, result, verifyArgv, writeFile } from './_harness.mjs';

test('scenario 03: small bug-fix path; failing reproduction then passing fix on the same command; readiness APPROVED', () => {
  const dir = makeRepo({ 'src/app.js': 'total = subtotal - discount // BUG: shipping missing\n' });
  const E = engine(dir);
  try {
    const c = E.json(['delivery', 'classify', '--type', 'bug-fix', '--size', 'small', '--risk', 'low']);
    assert.deepEqual(c.phases, ['00-intake', '01-discovery', '06-implementation', '07-qa', '10-handoff']);
    assert.deepEqual(c.gates, ['scope', 'release']);
    E.ok(['delivery', 'init', 'shipping-total', '--type', 'bug-fix', '--size', 'small', '--risk', 'low']);
    E.ok(['req', 'add'], req('Total includes shipping when a discount applies'));
    E.ok(['contract', 'answer', 'q01', '--status', 'answered', '--summary', 'Fix total when discount and shipping both apply']);
    E.ok(['contract', 'answer', 'q03', '--status', 'answered', '--summary', 'Only src/app.js total calculation']);
    E.ok(['contract', 'answer', 'q07', '--status', 'answered', '--summary', 'Regression check reproduces then verifies the fix']);
    E.ok(['approve', 'scope', '--statement', 'Go ahead and fix it']);
    E.ok(['task', 'add'], task({ requirements: ['REQ-001'] }));
    E.ok(['task', 'start', 'T-001']);
    assert.equal(E.json(['evidence', 'run', '--task', 'T-001', '--kind', 'test', ...verifyArgv()]).result, 'executed-failed', 'reproduction fails before the fix');
    writeFile(dir, 'src/app.js', 'total = subtotal - discount + shipping // FIXED\n');
    E.ok(['task', 'submit', 'T-001', '--result', '-'], result(['src/app.js'], { summary: 'Root cause: shipping omitted when discount applied' }));
    assert.equal(E.json(['evidence', 'run', '--task', 'T-001', '--kind', 'test', ...verifyArgv()]).result, 'executed-passed');
    E.ok(['task', 'complete', 'T-001']);
    const r = E.json(['quality', 'readiness']);
    assert.equal(r.status, 'APPROVED', JSON.stringify(r.blockers));
    assert.equal(E.state('shipping-total').contract.q08.computed, true);
    E.ok(['approve', 'release', '--statement', 'Release the fix']);
    assert.match(E.report('reports/q08-readiness.md', 'shipping-total'), /APPROVED/);
  } finally { E.done(); cleanup(dir); }
});
