// Regression tests for the final-review findings on the Claude Design handoff (C1, I1–I9, M2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { testCtx, makeDir, makeRepo, cleanup, writeFile, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { makeSnapshot, fixtureFiles } from '../helpers/design.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { answer } from '../../plugins/anvilos-core/engine/lib/contract.mjs';
import { addTask } from '../../plugins/anvilos-core/engine/lib/tasks.mjs';
import { addRequirement, addChangeRequest, approveChangeRequest } from '../../plugins/anvilos-core/engine/lib/requirements.mjs';
import { approve, approvalStatus } from '../../plugins/anvilos-core/engine/lib/approvals.mjs';
import { addArtifact } from '../../plugins/anvilos-core/engine/lib/evidence.mjs';
import { evaluateGate, requiredQualityGates } from '../../plugins/anvilos-core/engine/lib/quality.mjs';
import { recordEvidence } from '../../plugins/anvilos-core/engine/lib/evidence.mjs';
import { convertTokens, loadSnapshot, diffSnapshots, importDesign, recordDesignDiff, acceptDesign, declineDesign, linkScreenTasks, designBaseline } from '../../plugins/anvilos-core/engine/lib/design.mjs';

const TOK = () => JSON.parse(fixtureFiles()['project/ds/acme/tokens.json']);

// ---- C1: generated token files never carry canvas content as code ----
test('C1: tailwind output is pure data: a token value with quotes cannot break out of its string', () => {
  const t = TOK();
  const hostile = "A\"'+console.log(`INJECTED`),//";
  t.spacing.tokens[0].value = hostile;
  const out = convertTokens(t, 'tailwind').output;
  const data = JSON.parse(out.replace(/^export default /, '').replace(/;\s*$/, ''));
  assert.equal(data.theme.extend.spacing['space-md'], hostile, 'the value round-trips as inert data');
  const ok = convertTokens(TOK(), 'tailwind').output;
  const obj = JSON.parse(ok.replace(/^export default /, '').replace(/;\s*$/, ''));
  assert.equal(obj.theme.extend.spacing['space-md'], '16px');
});

test('C1: css output refuses token names or values that could inject rules', () => {
  const t = TOK();
  t.color.tokens[0].value.light = 'red;}body{display:none}:root{--z:0';
  assert.throws(() => convertTokens(t, 'css'), e => e.code === 'RULE_DESIGN' && /color-primary/.test(e.message));
  const n = TOK();
  n.spacing.tokens[0].name = 'x:1;}body{';
  assert.throws(() => convertTokens(n, 'css'), e => e.code === 'RULE_DESIGN');
  assert.ok(convertTokens(TOK(), 'json').output.includes('color-primary'), 'json stays data and is unaffected');
});

// ---- shared state helpers ----
function setup({ screens = [] } = {}) {
  const dir = makeDir();
  const ctx = testCtx({ projectDir: dir });
  const classification = { type: 'feature', size: 'standard', risk: 'medium', greenfield: false, layers: ['frontend'] };
  const s = newDelivery({ id: 'd1', title: 'T', request: 'R', classification, ...classify(classification, defaultConfig()), autonomy: 3, budgetLimits: { agentDispatches: 40, retriesPerTask: 3, parallelWriters: 3 } }, ctx);
  for (const q of ['q01', 'q02']) { writeFile(dir, `.anvilos/deliveries/d1/reports/${q}.md`, `# ${q}`); answer(s, { q, status: 'answered', report: `reports/${q}.md` }, ctx); }
  addRequirement(s, { text: 'r', kind: 'functional', priority: 'must', acceptance: ['a'] }, ctx);
  approve(s, { gate: 'scope', decision: 'approved', statement: 'yes, approved' }, ctx);
  const dirs = [dir];
  const snap = (mutate) => { const d = makeSnapshot(makeDir(), { mutate }); dirs.push(d); return loadSnapshot(d); };
  const base = snap();
  const doImport = () => importDesign(s, { snapshotId: '001', snapshot: base, manifest: base.manifest, screens }, ctx);
  const diff = (id, observed) => { const d = diffSnapshots(designBaseline(s, base, () => base), observed, s.design.declined); recordDesignDiff(s, { snapshotId: id, snapshot: observed, diff: d }, ctx); return d; };
  const task = (title) => { addTask(s, { title, owner: 'anvilos-engineering:frontend-engineer', kind: 'design', ownedPaths: [`src/${title}/**`], acceptance: ['a'], verification: [] }, ctx); return s.tasks.at(-1); };
  const cr = (snapshotId) => { addChangeRequest(s, { description: 'canvas', justification: 'Claude Design canvas changed after handoff', designSnapshot: snapshotId }, ctx); const c = s.changeRequests.at(-1); approveChangeRequest(s, c.id, 'Yes', ctx); return c.id; };
  return { s, ctx, base, snap, doImport, diff, task, cr, done: () => dirs.forEach(cleanup) };
}
const edit = (file, from, to) => (f) => { f[`project/${file}`] = f[`project/${file}`].replace(from, to); };
const designStatus = (s) => approvalStatus(s).find(a => a.gate === 'design');

test('I1: a design approval recorded before the canvas import is stale once a canvas exists', () => {
  const e = setup();
  try {
    addArtifact(e.s, { name: 'Mockup', type: 'design-mockup', path: 'reports/mock.html' }, e.ctx);
    approve(e.s, { gate: 'design', decision: 'approved', statement: 'Approved the mockup' }, e.ctx);
    assert.equal(designStatus(e.s).status, 'approved');
    e.doImport();
    assert.equal(designStatus(e.s).status, 'stale');
    assert.match(designStatus(e.s).reason, /before the canvas was imported/);
  } finally { e.done(); }
});

test('I2: accept requires the change request created for that snapshot', () => {
  const e = setup();
  try {
    e.doImport();
    addChangeRequest(e.s, { description: 'Add CSV export', justification: 'unrelated' }, e.ctx);
    approveChangeRequest(e.s, 'CR-001', 'Yes', e.ctx);
    e.diff('002', e.snap(edit('Home.dc.html', 'gap: 24px', 'gap: 32px')));
    assert.throws(() => acceptDesign(e.s, '002', 'CR-001', e.ctx), x => x.code === 'RULE_DESIGN' && /does not cover snapshot 002/.test(x.message));
    const ok = e.cr('002');
    acceptDesign(e.s, '002', ok, e.ctx);
    assert.equal(e.s.changeRequests.find(c => c.id === ok).designSnapshot, '002');
  } finally { e.done(); }
});

test('I3: every handed-off screen needs a linked task before the fidelity gate can pass', () => {
  const e = setup({ screens: ['Home', 'Detail'] });
  try {
    e.doImport();
    const t = e.task('home');
    linkScreenTasks(e.s, 'Home.dc.html', [t.id]);
    recordEvidence(e.s, { kind: 'review', gate: 'design-fidelity', summary: 'ok', producedBy: 'anvilos-engineering:ux-design-reviewer', relatesTo: [t.id], result: 'approved' }, e.ctx);
    const g = evaluateGate(e.s, 'design-fidelity', {});
    assert.equal(g.status, 'BLOCKED');
    assert.ok(g.reasons.some(r => /Detail\.dc\.html has no linked task/.test(r)), g.reasons.join(' | '));
    for (const sc of e.s.design.screens) sc.retired = true;
    assert.ok(!requiredQualityGates(e.s, null, defaultConfig()).includes('design-fidelity'), 'all screens retired: gate not required');
  } finally { e.done(); }
});

test('I4: accepting an older snapshot than the latest check is refused; a reverted screen clears its old pending change', () => {
  const e = setup();
  try {
    e.doImport();
    e.diff('002', e.snap(edit('Home.dc.html', 'gap: 24px', 'gap: 32px')));
    e.diff('003', e.snap(edit('Home.dc.html', 'gap: 24px', 'gap: 40px')));
    assert.throws(() => acceptDesign(e.s, '002', e.cr('002'), e.ctx), x => x.code === 'RULE_DESIGN' && /latest/.test(x.message));
    // the canvas goes back to the accepted design: the pending change is resolved as reverted
    e.diff('004', e.snap());
    assert.equal(e.s.design.changes.filter(c => c.status === 'pending').length, 0);
    assert.ok(e.s.design.changes.some(c => c.status === 'reverted'));
    assert.equal(designStatus(e.s).status === 'stale', false);
  } finally { e.done(); }
});

test('I4: a declined screen stays pinned to its accepted version when a later snapshot is accepted', () => {
  const e = setup();
  try {
    e.doImport();
    e.diff('002', e.snap(edit('Home.dc.html', 'gap: 24px', 'gap: 32px')));
    declineDesign(e.s, '002', 'Keep Home', e.ctx);
    const both = e.snap((f) => { edit('Home.dc.html', 'gap: 24px', 'gap: 32px')(f); edit('Detail.dc.html', 'gap: 16px', 'gap: 20px')(f); });
    e.diff('003', both);
    assert.deepEqual(e.s.design.changes.filter(c => c.status === 'pending').map(c => c.screen), ['Detail.dc.html']);
    acceptDesign(e.s, '003', e.cr('003'), e.ctx);
    const home = e.s.design.screens.find(x => x.path === 'Home.dc.html');
    assert.equal(home.snapshot, '001', 'Home keeps its accepted version');
    assert.equal(home.fingerprints.whole, e.base.screens.get('Home.dc.html').fingerprints.whole);
    assert.equal(e.s.design.screens.find(x => x.path === 'Detail.dc.html').snapshot, '003');
  } finally { e.done(); }
});

test('I5: declined removed and added screens are not raised again', () => {
  const e = setup();
  try {
    e.doImport();
    const gone = e.snap(f => { f['project/Phone.dc.html'] = null; });
    e.diff('002', gone);
    declineDesign(e.s, '002', 'Keep Phone', e.ctx);
    assert.equal(e.diff('003', gone).screens.find(x => x.path === 'Phone.dc.html').kind, 'unchanged');
    const extra = e.snap(f => { f['project/New.dc.html'] = f['project/Detail.dc.html']; });
    e.diff('004', extra);
    declineDesign(e.s, '004', 'No new screen', e.ctx);
    assert.equal(e.diff('005', extra).screens.find(x => x.path === 'New.dc.html').kind, 'unchanged');
  } finally { e.done(); }
});

test('I6: declining one token value does not hide a later, different value', () => {
  const e = setup();
  try {
    e.doImport();
    const tok = (v) => (f) => { const t = JSON.parse(f['project/ds/acme/tokens.json']); t.color.tokens[0].value.light = v; f['project/ds/acme/tokens.json'] = JSON.stringify(t); };
    e.diff('002', e.snap(tok('#111111')));
    declineDesign(e.s, '002', 'Keep the old primary', e.ctx);
    const d = e.diff('003', e.snap(tok('#ff0000')));
    assert.equal(d.screens.find(x => x.path === 'Home.dc.html').kind, 'style');
  } finally { e.done(); }
});

test('I7: a task linked to two screens stays blocked while either has a pending change', () => {
  const e = setup();
  try {
    e.doImport();
    const t = e.task('shared');
    linkScreenTasks(e.s, 'Detail.dc.html', [t.id]);
    e.diff('002', e.snap(edit('Detail.dc.html', 'gap: 16px', 'gap: 20px')));
    assert.equal(t.designStale, true);
    linkScreenTasks(e.s, 'Home.dc.html', [t.id]);
    assert.equal(t.designStale, true, 'linking to an unchanged screen must not unblock it');
  } finally { e.done(); }
});

test('I8: a design-system change with no var() reference is a pending change, and its tokens are listed', () => {
  const e = setup();
  try {
    e.doImport();
    approve(e.s, { gate: 'design', decision: 'approved', statement: 'Approved the canvas' }, e.ctx);
    const css = e.snap(f => { f['project/ds/acme/tokens.css'] += '\n.x{color:red}\n'; });
    const d = e.diff('002', css);
    assert.equal(d.designSystem.changed, true);
    assert.ok(e.s.design.changes.some(c => c.kind === 'design-system' && c.status === 'pending'));
    assert.equal(designStatus(e.s).status, 'stale');
    const tok = e.snap(f => { const t = JSON.parse(f['project/ds/acme/tokens.json']); t.radius.tokens[0].value = '8px'; f['project/ds/acme/tokens.json'] = JSON.stringify(t); });
    const d2 = e.diff('003', tok);
    assert.deepEqual(d2.tokens.map(t => t.name), ['radius-sm']);
    assert.ok(e.s.design.changes.some(c => c.kind === 'design-system' && c.snapshot === '003' && c.tokens.includes('radius-sm')));
  } finally { e.done(); }
});

// ---- CLI: I9 (unverified everywhere) and M2 (no copy kept for an unchanged check) ----
test('M2: an unchanged check keeps no snapshot copy; I8 human output lists token changes', () => {
  const dir = makeRepo({});
  const src = makeSnapshot(makeDir());
  const tokOnly = makeSnapshot(makeDir(), { mutate: f => { const t = JSON.parse(f['project/ds/acme/tokens.json']); t.radius.tokens[0].value = '8px'; f['project/ds/acme/tokens.json'] = JSON.stringify(t); } });
  const E = (a) => runEngine(a, { cwd: dir });
  try {
    E(['delivery', 'init', 'd1', '--type', 'feature', '--size', 'standard', '--layers', 'frontend']);
    E(['design', 'import', src]);
    const r = E(['design', 'diff', src]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(existsSync(path.join(dir, '.anvilos/deliveries/d1/design/snapshots/002')), false);
    assert.equal(readDelivery(dir, 'd1').design.checks.at(-1).snapshotId, null);
    const t = E(['design', 'diff', tokOnly]);
    assert.match(t.stdout, /radius-sm/);
    assert.match(t.stdout, /design system/i);
  } finally { cleanup(dir); cleanup(src); cleanup(tokOnly); }
});

test('I9: an unverified snapshot is marked in status, inventory and checklists after accept', () => {
  const dir = makeRepo({});
  const src = makeSnapshot(makeDir());
  const changed = makeSnapshot(makeDir(), { mutate: edit('Home.dc.html', 'gap: 24px', 'gap: 32px') });
  const E = (a) => runEngine(a, { cwd: dir });
  try {
    E(['delivery', 'init', 'd1', '--type', 'feature', '--size', 'standard', '--layers', 'frontend']);
    E(['design', 'import', src]);
    assert.equal(E(['design', 'diff', changed, '--unverified']).status, 0);
    const draft = JSON.parse(readFileSync(path.join(dir, '.anvilos/deliveries/d1/reports/design-cr-draft.json'), 'utf8'));
    assert.equal(draft.designSnapshot, '002');
    writeFileSync(path.join(dir, 'cr.json'), JSON.stringify(draft));
    assert.equal(E(['cr', 'add', '--input', 'cr.json']).status, 0);
    assert.equal(E(['cr', 'approve', 'CR-001', '--statement', 'Yes']).status, 0);
    assert.equal(E(['design', 'accept', '002', '--cr', 'CR-001']).status, 0);
    assert.match(E(['design', 'status']).stdout, /snapshot 002 \(unverified\)/);
    assert.match(E(['design', 'inventory']).stdout, /UNVERIFIED/);
    assert.match(E(['design', 'checklist', 'Home']).stdout, /unverified/i);
  } finally { cleanup(dir); cleanup(src); cleanup(changed); }
});
