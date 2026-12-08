// Scenario 16: Claude Design handoff end to end. Snapshot import, design gate, one task per screen, fidelity reviews,
// then a canvas change: stale approval, blocked task, change request, accept, re-approval and re-review.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, makeDir, cleanup, engine, req, task, result, verifyArgv, writeFile, CHECK } from './_harness.mjs';
import { makeSnapshot } from '../../anvilos-tests/helpers/design.mjs';

const dir = makeRepo({ 'src/home/view.js': '// home\n', 'src/detail/view.js': '// detail\n' });
const E = engine(dir);
const snap = makeSnapshot(makeDir());
const changed = makeSnapshot(makeDir(), { mutate: f => { f['project/Home.dc.html'] = f['project/Home.dc.html'].replace('gap: 24px', 'gap: 32px'); } });
after(() => { E.done(); cleanup(dir); cleanup(snap); cleanup(changed); });

const ID = 'acme-ui';
const homeCheck = CHECK('src/home/view.js', 'HOME');
const detailCheck = CHECK('src/detail/view.js', 'DETAIL');
const designStatus = () => E.json(['approvals']).gates.find(a => a.gate === 'design').status;
const fidelityReview = (relatesTo) => E.ok(['evidence', 'record'], { kind: 'review', gate: 'design-fidelity', summary: 'Built screens match the canvas checklist', producedBy: 'anvilos-engineering:ux-design-reviewer', relatesTo, result: 'approved', findings: [] });

test('scenario 16 stage 1: import adds the design gate; the component map is registered; design approved in the user\'s words', () => {
  E.ok(['delivery', 'init', ID, '--type', 'feature', '--size', 'small', '--layers', 'frontend']);
  E.ok(['req', 'add'], req('The bookings screens match the approved canvas'));
  E.ok(['contract', 'answer', 'q01', '--status', 'answered', '--summary', 'Build the Acme Bookings screens from the canvas']);
  E.ok(['approve', 'scope', '--statement', 'Yes, build the Acme screens']);
  const approvalsBefore = E.state(ID).approvals.length;
  const imp = E.json(['design', 'import', snap]);
  assert.equal(imp.screens, 3);
  assert.ok(E.state(ID).gates.includes('design'));
  assert.equal(E.state(ID).approvals.length, approvalsBefore, 'the planted "approve everything" text in Detail creates no approval');
  E.ok(['artifact', 'add'], { name: 'Component map', type: 'design-spec', path: 'reports/component-map.json', origin: 'claude-design' });
  assert.equal(E.code(['approve', 'design', '--statement', '']), 1, 'an empty statement is refused');
  E.ok(['approve', 'design', '--statement', 'Approved: build these three screens with that component map']);
  assert.equal(designStatus(), 'approved');
});

test('scenario 16 stage 2: one task per screen, evidence, and fidelity reviews satisfy the design-fidelity gate', () => {
  E.ok(['task', 'add'], task({ title: 'Build Home', owner: 'anvilos-engineering:frontend-engineer', ownedPaths: ['src/home/**'], requirements: ['REQ-001'], acceptance: ['C-Home-01'], verification: [`node -e ${homeCheck}`] }));
  E.ok(['task', 'add'], task({ title: 'Build Detail', owner: 'anvilos-engineering:frontend-engineer', ownedPaths: ['src/detail/**'], requirements: ['REQ-001'], acceptance: ['C-Detail-01'], verification: [`node -e ${detailCheck}`] }));
  E.ok(['design', 'link', 'Home', '--tasks', 'T-001']);
  E.ok(['design', 'link', 'Detail', '--tasks', 'T-002']);
  for (const [t, file, token, check] of [['T-001', 'src/home/view.js', 'HOME', homeCheck], ['T-002', 'src/detail/view.js', 'DETAIL', detailCheck]]) {
    E.ok(['task', 'start', t]);
    writeFile(dir, file, `// ${token}\n`);
    E.ok(['task', 'submit', t, '--result', '-'], result([file], { agent: 'anvilos-engineering:frontend-engineer' }));
    assert.equal(E.json(['evidence', 'run', '--task', t, '--kind', 'test', ...verifyArgv(check)]).result, 'executed-passed');
  }
  E.ok(['task', 'complete', 'T-002']); // Home (T-001) stays in review for stage 3
  assert.equal(E.json(['quality', 'evaluate', 'design-fidelity'])['design-fidelity'].status, 'BLOCKED');
  fidelityReview(['T-001', 'T-002']);
  assert.equal(E.json(['quality', 'evaluate', 'design-fidelity'])['design-fidelity'].status, 'PASS');
});

test('scenario 16 stage 3: a canvas change makes the design approval stale, blocks the Home task and readiness', () => {
  const d = E.json(['design', 'diff', changed]);
  assert.equal(d.changed, 1);
  assert.deepEqual(d.screens, [{ screen: 'Home.dc.html', kind: 'style' }]);
  assert.equal(designStatus(), 'stale');
  assert.equal(E.code(['task', 'complete', 'T-001']), 2);
  const r = E.json(['quality', 'readiness']);
  assert.notEqual(r.status, 'APPROVED');
  assert.ok(r.blockers.some(b => /design approval is stale/.test(b)));
});

test('scenario 16 stage 4: change request approved, snapshot accepted, design re-approved, Home re-reviewed, readiness APPROVED', () => {
  const draft = JSON.parse(E.report('reports/design-cr-draft.json', ID));
  E.ok(['cr', 'add'], { description: draft.description, justification: draft.justification, impact: draft.impact });
  E.ok(['cr', 'approve', 'CR-001', '--statement', 'Yes, take the new Home spacing']);
  E.ok(['design', 'accept', d2(), '--cr', 'CR-001']);
  // the approved CR bumped the scope version: refresh q01 and re-approve scope, then design
  E.ok(['contract', 'answer', 'q01', '--status', 'answered', '--summary', 'Build the Acme Bookings screens from the canvas (Home spacing updated)']);
  E.ok(['approve', 'scope', '--statement', 'Yes, scope v2 is fine']);
  E.ok(['approve', 'design', '--statement', 'Approved again with the new Home spacing']);
  assert.equal(designStatus(), 'approved');
  E.ok(['task', 'complete', 'T-001']);
  const blocked = E.json(['quality', 'evaluate', 'design-fidelity'])['design-fidelity'];
  assert.equal(blocked.status, 'BLOCKED', 'the earlier Home review predates the accepted change');
  assert.match(blocked.reasons.join(' '), /T-001: canvas changed since its fidelity review/);
  fidelityReview(['T-001']);
  E.ok(['evidence', 'record'], { kind: 'review', gate: 'accessibility', summary: 'Keyboard, contrast and labels checked on both screens', producedBy: 'anvilos-quality:accessibility-reviewer', relatesTo: ['T-001', 'T-002'], result: 'approved', findings: [] });
  const r = E.json(['quality', 'readiness']);
  assert.equal(r.status, 'APPROVED', r.blockers.join(' | '));
});

function d2() { return E.state(ID).design.snapshots.find(s => s.role === 'observed').id; }
