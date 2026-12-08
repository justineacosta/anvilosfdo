import test from 'node:test';
import assert from 'node:assert/strict';
import { testCtx, makeDir, cleanup, writeFile } from '../helpers/fixture.mjs';
import { makeSnapshot } from '../helpers/design.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { answer } from '../../plugins/anvilos-core/engine/lib/contract.mjs';
import { addTask, completeTask } from '../../plugins/anvilos-core/engine/lib/tasks.mjs';
import { addRequirement, addChangeRequest, approveChangeRequest } from '../../plugins/anvilos-core/engine/lib/requirements.mjs';
import { approve, approvalStatus } from '../../plugins/anvilos-core/engine/lib/approvals.mjs';
import { validateDelivery } from '../../plugins/anvilos-core/engine/lib/schema.mjs';
import { loadSnapshot, diffSnapshots, importDesign, recordDesignDiff, acceptDesign, declineDesign, linkScreenTasks } from '../../plugins/anvilos-core/engine/lib/design.mjs';

const req = { text: 'r', kind: 'functional', priority: 'must', acceptance: ['a'] };

/** A standard feature delivery with the scope gate approved, plus a fixture snapshot folder. */
function setup() {
  const dir = makeDir();
  const ctx = testCtx({ projectDir: dir });
  const classification = { type: 'feature', size: 'standard', risk: 'medium', greenfield: false, layers: ['frontend'] };
  const s = newDelivery({ id: 'd1', title: 'T', request: 'R', classification, ...classify(classification, defaultConfig()), autonomy: 3, budgetLimits: { agentDispatches: 40, retriesPerTask: 3, parallelWriters: 3 } }, ctx);
  for (const q of ['q01', 'q02']) { writeFile(dir, `.anvilos/deliveries/d1/reports/${q}.md`, `# ${q}`); answer(s, { q, status: 'answered', report: `reports/${q}.md` }, ctx); }
  addRequirement(s, req, ctx);
  approve(s, { gate: 'scope', decision: 'approved', statement: 'yes, approved' }, ctx);
  const snapDir = makeSnapshot(makeDir());
  return { dir, ctx, s, snapDir, done: () => { cleanup(dir); cleanup(snapDir); } };
}
const imp = (s, snapDir, ctx, id = '001', screens = []) => importDesign(s, { snapshotId: id, snapshot: loadSnapshot(snapDir), manifest: loadSnapshot(snapDir).manifest, screens }, ctx);
const designStatus = (s) => approvalStatus(s).find(a => a.gate === 'design');

function changedSnapshot(edit) {
  return makeSnapshot(makeDir(), { mutate: f => { f['project/Home.dc.html'] = edit(f['project/Home.dc.html']); } });
}
function diffInto(s, snapDir, obsDir, ctx, id = '002') {
  const observed = loadSnapshot(obsDir);
  const diff = diffSnapshots(loadSnapshot(snapDir), observed, s.design.declined);
  recordDesignDiff(s, { snapshotId: id, snapshot: observed, diff }, ctx);
  return diff;
}

test('import registers screens and adds the design gate', () => {
  const { s, snapDir, ctx, done } = setup();
  try {
    imp(s, snapDir, ctx);
    assert.ok(s.gates.includes('design'));
    const arts = s.artifacts.filter(a => a.type === 'design-mockup');
    assert.equal(arts.length, 3);
    assert.equal(arts[0].origin, 'claude-design');
    assert.equal(arts[0].url, 'https://claude.ai/artifact/FIXTURE#artboard-Home');
    assert.equal(arts[0].path, 'design/snapshots/001/project/Home.dc.html');
    assert.equal(s.design.source.url, 'https://claude.ai/artifact/FIXTURE');
    assert.equal(s.design.screens.length, 3);
    assert.equal(s.design.screens[0].artifact, arts[0].id);
    assert.deepEqual(validateDelivery(s), []);
  } finally { done(); }
});

test('second import refused: same canvas → use design diff; other canvas → one canvas per delivery', () => {
  const { s, snapDir, ctx, done } = setup();
  try {
    imp(s, snapDir, ctx);
    assert.throws(() => imp(s, snapDir, ctx, '002'), e => e.code === 'RULE_DESIGN' && /design diff/.test(e.message));
    const snap = loadSnapshot(snapDir);
    snap.manifest.source.slug = 'other-canvas';
    assert.throws(() => importDesign(s, { snapshotId: '002', snapshot: snap, manifest: snap.manifest }, ctx), e => e.code === 'RULE_DESIGN' && /one canvas per delivery/.test(e.message));
  } finally { done(); }
});

test('design approval goes stale on a pending change and is fresh again after decline', () => {
  const { s, snapDir, ctx, done } = setup();
  const obs = changedSnapshot(h => h.replace('gap: 24px', 'gap: 32px'));
  try {
    imp(s, snapDir, ctx);
    approve(s, { gate: 'design', decision: 'approved', statement: 'Approved, build these screens' }, ctx);
    assert.equal(designStatus(s).status, 'approved');
    const d = diffInto(s, snapDir, obs, ctx);
    assert.equal(d.changed, 1);
    assert.equal(designStatus(s).status, 'stale');
    assert.match(designStatus(s).reason, /canvas changed since design approval/);
    assert.throws(() => declineDesign(s, '002', '', ctx), e => e.code === 'RULE_APPROVAL' || e.code === 'RULE_DESIGN');
    declineDesign(s, '002', 'Keep the current design', ctx);
    assert.equal(designStatus(s).status, 'approved');
    assert.equal(s.design.changes[0].status, 'declined');
    // the same change is not raised again
    const again = diffInto(s, snapDir, obs, ctx, '003');
    assert.equal(again.changed, 0);
  } finally { done(); cleanup(obs); }
});

test('accept refused before the CR is approved, allowed after; design approval stale until re-approved', () => {
  const { s, snapDir, ctx, done } = setup();
  const obs = changedSnapshot(h => h.replace("Today's bookings", 'Bookings today'));
  try {
    imp(s, snapDir, ctx);
    approve(s, { gate: 'design', decision: 'approved', statement: 'Approved' }, ctx);
    diffInto(s, snapDir, obs, ctx);
    addChangeRequest(s, { description: 'Canvas copy change on Home', justification: 'Claude Design canvas changed after handoff', designSnapshot: '002' }, ctx);
    const cr = s.changeRequests.at(-1).id;
    assert.throws(() => acceptDesign(s, '002', cr, ctx), e => e.code === 'RULE_DESIGN' && /not approved/.test(e.message));
    approveChangeRequest(s, cr, 'Yes, take the new copy', ctx);
    acceptDesign(s, '002', cr, ctx);
    assert.equal(s.design.current.snapshot, 'design/snapshots/002');
    assert.equal(s.design.changes[0].status, 'accepted');
    assert.equal(designStatus(s).status, 'stale');
    approve(s, { gate: 'design', decision: 'approved', statement: 'Approved again' }, ctx);
    assert.equal(designStatus(s).status, 'approved');
  } finally { done(); cleanup(obs); }
});

test('a task for a changed screen cannot complete until the change is resolved', () => {
  const { s, snapDir, ctx, done } = setup();
  const obs = changedSnapshot(h => h.replace('gap: 24px', 'gap: 32px'));
  try {
    imp(s, snapDir, ctx);
    addTask(s, { title: 'Build Home', owner: 'anvilos-engineering:frontend-engineer', kind: 'design', ownedPaths: ['src/home/**'], acceptance: ['matches Home'], verification: [] }, ctx);
    const t = s.tasks.at(-1);
    linkScreenTasks(s, 'Home.dc.html', [t.id]);
    assert.deepEqual(s.design.screens[0].tasks, [t.id]);
    diffInto(s, snapDir, obs, ctx);
    assert.equal(t.designStale, true);
    t.status = 'review';
    assert.throws(() => completeTask(s, t.id, ctx), e => e.code === 'RULE_DESIGN' && /changed in the canvas/.test(e.message));
    declineDesign(s, '002', 'Keep the current design', ctx);
    assert.equal(t.designStale, false);
    completeTask(s, t.id, ctx);
    assert.equal(t.status, 'done');
  } finally { done(); cleanup(obs); }
});

test('delivery without design still validates; malformed design is reported', () => {
  const { s, done } = setup();
  try {
    assert.deepEqual(validateDelivery(s), []);
    s.design = { source: {}, current: {}, screens: 'x' };
    const errs = validateDelivery(s);
    assert.ok(errs.some(e => /design\.source\.url/.test(e)));
    assert.ok(errs.some(e => /design\.screens/.test(e)));
  } finally { done(); }
});

// ---- Task 6: design-fidelity quality gate ----
import { requiredQualityGates, evaluateGate, readiness } from '../../plugins/anvilos-core/engine/lib/quality.mjs';
import { recordEvidence } from '../../plugins/anvilos-core/engine/lib/evidence.mjs';

function handedOff() {
  const env = setup();
  const { s, snapDir, ctx } = env;
  imp(s, snapDir, ctx, '001', ['Home', 'Detail']);
  for (const screen of ['Home', 'Detail']) {
    addTask(s, { title: `Build ${screen}`, owner: 'anvilos-engineering:frontend-engineer', kind: 'design', ownedPaths: [`src/${screen.toLowerCase()}/**`], acceptance: [`matches ${screen}`], verification: [] }, ctx);
    linkScreenTasks(s, `${screen}.dc.html`, [s.tasks.at(-1).id]);
  }
  return env;
}
const review = (s, ctx, relatesTo, over = {}) => recordEvidence(s, { kind: 'review', gate: 'design-fidelity', summary: 'Matches the canvas checklist', producedBy: 'anvilos-engineering:ux-design-reviewer', relatesTo, result: 'approved', findings: [], ...over }, ctx);
const fidelity = (s) => evaluateGate(s, 'design-fidelity', {});

test('fidelity gate is required only with a design handoff', () => {
  const { s, snapDir, ctx, done } = setup();
  try {
    assert.ok(!requiredQualityGates(s, null, defaultConfig()).includes('design-fidelity'));
    imp(s, snapDir, ctx);
    assert.ok(requiredQualityGates(s, null, defaultConfig()).includes('design-fidelity'));
  } finally { done(); }
});

test('fidelity: owner self-review is ignored', () => {
  const { s, ctx, done } = handedOff();
  try {
    review(s, ctx, s.tasks.map(t => t.id), { producedBy: 'anvilos-engineering:frontend-engineer' });
    const g = fidelity(s);
    assert.equal(g.status, 'BLOCKED');
    assert.ok(g.reasons.some(r => /independent review required/.test(r)));
  } finally { done(); }
});

test('fidelity: an uncovered screen task blocks', () => {
  const { s, ctx, done } = handedOff();
  try {
    review(s, ctx, [s.tasks[0].id]);
    const g = fidelity(s);
    assert.equal(g.status, 'BLOCKED');
    assert.ok(g.reasons.some(r => r.includes(`review does not cover: ${s.tasks[1].id}`)));
    review(s, ctx, [s.tasks[1].id]);
    assert.equal(fidelity(s).status, 'PASS');
  } finally { done(); }
});

test('fidelity: a high finding fails, a medium one warns', () => {
  const { s, ctx, done } = handedOff();
  try {
    review(s, ctx, s.tasks.map(t => t.id), { findings: [{ severity: 'high', title: 'Header layout differs from canvas', evidence: 'C-Home-02' }] });
    assert.equal(fidelity(s).status, 'FAILED');
  } finally { done(); }
  const env = handedOff();
  try {
    review(env.s, env.ctx, env.s.tasks.map(t => t.id), { findings: [{ severity: 'medium', title: 'Spacing slightly off', evidence: 'C-Home-04' }] });
    assert.equal(fidelity(env.s).status, 'PASS WITH WARNINGS');
  } finally { env.done(); }
});

test('readiness lists design-fidelity until reviews cover every screen task', () => {
  const { s, ctx, done } = handedOff();
  try {
    const before = readiness(s, {});
    assert.ok(before.blockers.some(b => /quality gate design-fidelity BLOCKED/.test(b)));
    review(s, ctx, s.tasks.map(t => t.id));
    const after = readiness(s, {});
    assert.ok(!after.blockers.some(b => /design-fidelity/.test(b)));
  } finally { done(); }
});

test('fidelity: a review recorded before an accepted canvas change no longer counts for that screen', () => {
  const { s, snapDir, ctx, done } = handedOff();
  const obs = changedSnapshot(h => h.replace('gap: 24px', 'gap: 32px'));
  try {
    review(s, ctx, s.tasks.map(t => t.id));
    assert.equal(fidelity(s).status, 'PASS');
    diffInto(s, snapDir, obs, ctx);
    addChangeRequest(s, { description: 'Home spacing', justification: 'Claude Design canvas changed after handoff', designSnapshot: '002' }, ctx);
    approveChangeRequest(s, s.changeRequests.at(-1).id, 'Yes', ctx);
    acceptDesign(s, '002', s.changeRequests.at(-1).id, ctx);
    const g = fidelity(s);
    assert.equal(g.status, 'BLOCKED');
    assert.ok(g.reasons.some(r => /re-review/.test(r) && r.includes(s.tasks[0].id)), g.reasons.join(' | '));
    review(s, ctx, [s.tasks[0].id]);
    assert.equal(fidelity(s).status, 'PASS');
  } finally { done(); cleanup(obs); }
});
