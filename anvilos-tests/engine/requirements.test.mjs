import test from 'node:test';
import assert from 'node:assert/strict';
import { testCtx, makeDir, cleanup, writeJson, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { answer } from '../../plugins/anvilos-core/engine/lib/contract.mjs';
import { addTask, startTask, submitTask } from '../../plugins/anvilos-core/engine/lib/tasks.mjs';
import { addRequirement, addChangeRequest, approveChangeRequest, rejectChangeRequest, trace, coverage } from '../../plugins/anvilos-core/engine/lib/requirements.mjs';
import { approve, approvalStatus } from '../../plugins/anvilos-core/engine/lib/approvals.mjs';

function smallDelivery() {
  const classification = { type: 'bug-fix', size: 'small', risk: 'low', greenfield: false, layers: [] };
  return newDelivery({ id: 'd1', title: 'T', request: 'R', classification, ...classify(classification, defaultConfig()), autonomy: 3, budgetLimits: { agentDispatches: 15, retriesPerTask: 3, parallelWriters: 3 } }, testCtx());
}
const req = (over = {}) => ({ text: 'Discount and shipping are both applied to the total', kind: 'functional', priority: 'must', acceptance: ['total = subtotal - discount + shipping'], ...over });
function approvedScope(ctx) {
  const s = smallDelivery();
  addRequirement(s, req({ stories: [{ text: 'As a shopper I see the right total' }] }), ctx);
  answer(s, { q: 'q01', status: 'answered', summary: 'fix total' }, ctx);
  approve(s, { gate: 'scope', decision: 'approved', statement: 'Yes, approve that scope.' }, ctx);
  return s;
}

test('addRequirement validates and assigns REQ and ST ids', () => {
  const ctx = testCtx();
  const s = smallDelivery();
  assert.throws(() => addRequirement(s, { text: 'x' }, ctx), { code: 'USAGE' });
  addRequirement(s, req({ stories: [{ text: 'story a' }, { text: 'story b' }] }), ctx);
  addRequirement(s, req({ stories: [{ text: 'story c' }] }), ctx);
  assert.deepEqual(s.requirements.map(r => r.id), ['REQ-001', 'REQ-002']);
  assert.deepEqual(s.requirements.flatMap(r => r.stories.map(st => st.id)), ['ST-001', 'ST-002', 'ST-003']);
  assert.equal(s.requirements[0].status, 'proposed');
});

test('requirement added after baseline refused: use change request', () => {
  const ctx = testCtx();
  const s = approvedScope(ctx);
  assert.throws(() => addRequirement(s, req(), ctx), (e) => e.code === 'RULE_SCOPE' && /change request/.test(e.message));
});

test('approved CR increments scope version, adds and descopes requirements, stales approvals and contract answers', () => {
  const ctx = testCtx();
  const s = approvedScope(ctx);
  addChangeRequest(s, { description: 'Also support coupons', justification: 'Marketing launch', impact: 'checkout module', effort: '1d', risk: 'low', requirements: [req({ text: 'Coupons reduce the total' })], removes: ['REQ-001'] }, ctx);
  assert.equal(s.changeRequests[0].status, 'proposed');
  assert.throws(() => approveChangeRequest(s, 'CR-001', '', ctx), { code: 'RULE_APPROVAL' });
  approveChangeRequest(s, 'CR-001', 'Approved, add coupons.', ctx);
  assert.equal(s.scope.currentVersion, 2);
  assert.equal(s.requirements.find(r => r.id === 'REQ-001').status, 'descoped');
  assert.equal(s.requirements.find(r => r.id === 'REQ-002').status, 'approved');
  assert.equal(s.requirements.find(r => r.id === 'REQ-002').addedBy, 'CR-001');
  assert.equal(approvalStatus(s).find(a => a.gate === 'scope').status, 'stale');
  assert.throws(() => approve(s, { gate: 'scope', decision: 'approved', statement: 'Re-approved with coupons.' }, ctx), /q01 is not answered \(or is stale\)/);
  answer(s, { q: 'q01', status: 'answered', summary: 'fix total and support coupons' }, ctx);
  approve(s, { gate: 'scope', decision: 'approved', statement: 'Re-approved with coupons.' }, ctx);
  assert.equal(s.scope.baselines.length, 2);
  assert.equal(s.scope.baselines[1].version, 2);
});

test('rejected CR changes nothing in scope', () => {
  const ctx = testCtx();
  const s = approvedScope(ctx);
  addChangeRequest(s, { description: 'x', justification: 'y', requirements: [] }, ctx);
  rejectChangeRequest(s, 'CR-001', 'No, not now.', ctx);
  assert.equal(s.changeRequests[0].status, 'rejected');
  assert.equal(s.scope.currentVersion, 1);
});

test('trace links requirement → tasks → changed files', () => {
  const ctx = testCtx();
  const s = approvedScope(ctx);
  addTask(s, { title: 'Fix', owner: 'anvilos-engineering:backend-engineer', kind: 'implementation', ownedPaths: ['src/**'], requirements: ['REQ-001'], acceptance: ['a'], verification: ['npm test'] }, ctx);
  startTask(s, 'T-001', {}, ctx);
  submitTask(s, 'T-001', { status: 'complete', filesChanged: ['src/total.js'] }, ctx);
  const [t] = trace(s, 'REQ-001');
  assert.deepEqual(t.tasks, ['T-001']);
  assert.deepEqual(t.files, ['src/total.js']);
  assert.deepEqual(t.stories.map(x => x.id), ['ST-001']);
});

test('coverage reports untraced requirements and tasks without requirement (scope creep)', () => {
  const ctx = testCtx();
  const s = approvedScope(ctx);
  addTask(s, { title: 'Unrelated refactor', owner: 'x', kind: 'implementation', ownedPaths: ['lib/**'], acceptance: ['a'], verification: ['npm test'] }, ctx);
  const c = coverage(s);
  assert.deepEqual(c.untraced, ['REQ-001']);
  assert.deepEqual(c.tasksWithoutRequirement, ['T-001']);
  assert.equal(c.approved, 1);
  assert.equal(c.implemented, 0);
});

test('cli: req add, cr add/approve, req coverage', () => {
  const dir = makeDir();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
    writeJson(dir, 'r.json', req());
    assert.equal(runEngine(['req', 'add', '--input', 'r.json'], { cwd: dir }).status, 0);
    assert.equal(runEngine(['contract', 'answer', 'q01', '--status', 'answered', '--summary', 'x'], { cwd: dir }).status, 0);
    const a = runEngine(['approve', 'scope', '--statement', 'Approved as discussed'], { cwd: dir });
    assert.equal(a.status, 0, a.stderr);
    assert.equal(runEngine(['req', 'add', '--input', 'r.json'], { cwd: dir }).status, 2);
    writeJson(dir, 'cr.json', { description: 'more', justification: 'why', requirements: [req({ text: 'New one' })] });
    assert.equal(runEngine(['cr', 'add', '--input', 'cr.json'], { cwd: dir }).status, 0);
    assert.equal(runEngine(['cr', 'approve', 'CR-001', '--statement', 'ok go'], { cwd: dir }).status, 0);
    const c = runEngine(['req', 'coverage', '--json'], { cwd: dir });
    assert.equal(c.json.approved, 2);
    assert.equal(readDelivery(dir, 'd1').scope.currentVersion, 2);
  } finally { cleanup(dir); }
});
