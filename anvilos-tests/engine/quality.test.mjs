import test from 'node:test';
import assert from 'node:assert/strict';
import { testCtx, makeRepo, cleanup, writeFile, writeJson, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { addTask } from '../../plugins/anvilos-core/engine/lib/tasks.mjs';
import { addRequirement } from '../../plugins/anvilos-core/engine/lib/requirements.mjs';
import { approve } from '../../plugins/anvilos-core/engine/lib/approvals.mjs';
import { answer } from '../../plugins/anvilos-core/engine/lib/contract.mjs';
import { addRisk } from '../../plugins/anvilos-core/engine/lib/risks.mjs';
import { requiredQualityGates, evaluateGate, readiness, completeDelivery } from '../../plugins/anvilos-core/engine/lib/quality.mjs';

const node = process.execPath;
const PASS = [node, '-e', 'process.exit(0)'];
const FAIL = [node, '-e', 'process.exit(1)'];
const key = (argv) => argv.join(' ');

function lib(size = 'standard', layers = ['backend']) {
  const classification = { type: 'feature', size, risk: 'medium', greenfield: false, layers };
  return newDelivery({ id: 'd1', title: 'T', request: 'R', classification, ...classify(classification, defaultConfig()), autonomy: 3, budgetLimits: { agentDispatches: 40, retriesPerTask: 3, parallelWriters: 3 } }, testCtx());
}
function execEv(s, id, task, argv, result, fp = 'fp') {
  s.evidence.push({ id, kind: 'test', command: argv, verificationKey: key(argv), exitCode: result === 'executed-passed' ? 0 : 1, result, relatesTo: [task], producedBy: 'orchestrator', fingerprint: fp });
}
function review(s, id, gate, producedBy, relatesTo, findings = []) {
  s.evidence.push({ id, kind: 'review', gate, summary: 'r', producedBy, relatesTo, result: 'reviewed', findings: findings.map((f, i) => ({ id: `${id}-F${i + 1}`, status: 'open', ...f })) });
}

/** CLI fixture: small bug-fix delivery with one task verified by `node -e <script>` reading src/a.js. */
function cliFixture(script = "process.exit(require('fs').readFileSync('src/a.js','utf8').includes('ok')?0:1)") {
  const dir = makeRepo({ 'src/a.js': 'ok' });
  runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
  writeJson(dir, 't.json', { title: 'Fix', owner: 'anvilos-engineering:backend-engineer', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: [`node -e ${script}`] });
  runEngine(['task', 'add', '--input', 't.json'], { cwd: dir });
  runEngine(['task', 'start', 'T-001'], { cwd: dir });
  writeJson(dir, 'r.json', { status: 'complete', filesChanged: ['src/a.js'] });
  runEngine(['task', 'submit', 'T-001', '--result', 'r.json'], { cwd: dir });
  return { dir, script };
}

test('task complete refused without passing evidence, then allowed after evidence run passes', () => {
  const { dir, script } = cliFixture();
  try {
    const r1 = runEngine(['task', 'complete', 'T-001'], { cwd: dir });
    assert.equal(r1.status, 2);
    assert.match(r1.stderr, /missing/);
    assert.equal(runEngine(['evidence', 'run', '--task', 'T-001', '--kind', 'test', '--', 'node', '-e', script], { cwd: dir }).status, 0);
    const r2 = runEngine(['task', 'complete', 'T-001'], { cwd: dir });
    assert.equal(r2.status, 0, r2.stderr);
    const s = readDelivery(dir, 'd1');
    assert.equal(s.tasks[0].status, 'done');
    assert.equal(s.acceptance.engineering, 'complete');
  } finally { cleanup(dir); }
});

test('evidence made stale by later file change blocks completion', () => {
  const { dir, script } = cliFixture();
  try {
    runEngine(['evidence', 'run', '--task', 'T-001', '--', 'node', '-e', script], { cwd: dir });
    writeFile(dir, 'src/a.js', 'ok but edited');
    const r = runEngine(['task', 'complete', 'T-001'], { cwd: dir });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /stale/);
  } finally { cleanup(dir); }
});

test('failed evidence blocks completion with "failed"', () => {
  const { dir, script } = cliFixture();
  try {
    writeFile(dir, 'src/a.js', 'nope');
    runEngine(['evidence', 'run', '--task', 'T-001', '--', 'node', '-e', script], { cwd: dir });
    const r = runEngine(['task', 'complete', 'T-001'], { cwd: dir });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /failed/);
  } finally { cleanup(dir); }
});

test('required quality gates follow size, layers, risk and project scripts', () => {
  const s = lib('small', ['frontend']);
  assert.deepEqual(requiredQualityGates(s, { scripts: {} }, defaultConfig()), ['requirements', 'tests', 'accessibility']);
  const s2 = lib('large', ['api']);
  assert.deepEqual(requiredQualityGates(s2, { scripts: { build: 'x' } }, defaultConfig()), ['requirements', 'tests', 'build', 'code-review', 'security', 'docs', 'operational']);
});

test('tests gate FAILED on failing evidence, BLOCKED on missing', () => {
  const ctx = testCtx();
  const s = lib();
  addTask(s, { title: 'a', owner: 'x', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: [key(PASS)] }, ctx);
  addTask(s, { title: 'b', owner: 'x', kind: 'implementation', ownedPaths: ['lib/**'], acceptance: ['a'], verification: [key(FAIL)] }, ctx);
  assert.equal(evaluateGate(s, 'tests', ctx).status, 'BLOCKED');
  execEv(s, 'EV-001', 'T-001', PASS, 'executed-passed');
  execEv(s, 'EV-002', 'T-002', FAIL, 'executed-failed');
  const g = evaluateGate(s, 'tests', ctx);
  assert.equal(g.status, 'FAILED');
  assert.deepEqual(g.basis, ['EV-001', 'EV-002']);
});

test('review by task owner does not satisfy code-review (independence)', () => {
  const ctx = testCtx();
  const s = lib();
  addTask(s, { title: 'a', owner: 'anvilos-engineering:backend-engineer', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: ['x'] }, ctx);
  review(s, 'EV-001', 'code-review', 'anvilos-engineering:backend-engineer', ['T-001']);
  const g = evaluateGate(s, 'code-review', ctx);
  assert.equal(g.status, 'BLOCKED');
  assert.match(g.reasons.join(), /independent review required/);
  review(s, 'EV-002', 'code-review', 'anvilos-quality:code-reviewer', ['T-001']);
  assert.equal(evaluateGate(s, 'code-review', ctx).status, 'PASS');
});

test('open high finding fails security; medium gives warnings', () => {
  const ctx = testCtx();
  const s = lib();
  addTask(s, { title: 'a', owner: 'dev', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: ['x'] }, ctx);
  review(s, 'EV-001', 'security', 'anvilos-quality:security-reviewer', ['T-001'], [{ title: 'IDOR', severity: 'high' }]);
  assert.equal(evaluateGate(s, 'security', ctx).status, 'FAILED');
  s.evidence[0].findings[0].severity = 'medium';
  assert.equal(evaluateGate(s, 'security', ctx).status, 'PASS WITH WARNINGS');
});

test('waiver turns blocked docs gate into PASS WITH WARNINGS but cannot waive security critical', () => {
  const ctx = testCtx();
  const s = lib('large', ['api']);
  assert.equal(evaluateGate(s, 'docs', ctx).status, 'BLOCKED');
  approve(s, { waiver: 'docs', decision: 'approved', statement: 'docs next sprint' }, ctx);
  const g = evaluateGate(s, 'docs', ctx);
  assert.equal(g.status, 'PASS WITH WARNINGS');
  assert.match(g.reasons.join(), /waived/);
  review(s, 'EV-001', 'security', 'anvilos-quality:security-reviewer', [], [{ title: 'RCE', severity: 'critical' }]);
  s.approvals.push({ id: 'APR-099', waiver: 'security', decision: 'approved', statement: 'x', scopeVersion: 1, planVersion: 0 });
  assert.equal(evaluateGate(s, 'security', ctx).status, 'FAILED');
});

test('readiness precedence: FAILED gate → BLOCKED even if tasks incomplete', () => {
  const ctx = testCtx();
  const s = lib();
  addTask(s, { title: 'a', owner: 'x', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: [key(FAIL)] }, ctx);
  execEv(s, 'EV-001', 'T-001', FAIL, 'executed-failed');
  const r = readiness(s, ctx);
  assert.equal(r.status, 'BLOCKED');
  assert.ok(r.blockers.some(b => /tests/.test(b)));
  addRisk(s, { title: 'data loss', probability: 3, impact: 5, mitigation: '' }, ctx);
  assert.ok(readiness(s, ctx).blockers.some(b => /RISK-001/.test(b)));
});

test('readiness APPROVED only when all required gates PASS and approvals fresh', () => {
  const ctx = testCtx({ registry: { installedStatus: 'known', entries: [{ qualifiedName: 'a:dev', name: 'dev', kind: 'agent', plugin: 'a', source: 'bundled' }], overlaps: [] } });
  const s = lib('small', []);
  addRequirement(s, { text: 'r', kind: 'functional', priority: 'must', acceptance: ['a'] }, ctx);
  answer(s, { q: 'q01', status: 'answered', summary: 'x' }, ctx);
  assert.equal(readiness(s, ctx).status, 'NOT READY');
  approve(s, { gate: 'scope', decision: 'approved', statement: 'ok' }, ctx);
  addTask(s, { title: 'a', owner: 'a:dev', kind: 'implementation', ownedPaths: ['src/**'], requirements: ['REQ-001'], acceptance: ['a'], verification: [key(PASS)] }, ctx);
  s.tasks[0].status = 'done';
  execEv(s, 'EV-001', 'T-001', PASS, 'executed-passed');
  const r = readiness(s, ctx);
  assert.equal(r.status, 'APPROVED', JSON.stringify(r));
  addRisk(s, { title: 'minor', probability: 2, impact: 3, mitigation: 'watch' }, ctx);
  assert.equal(readiness(s, ctx).status, 'APPROVED WITH WARNINGS');
});

test('q08 is set by readiness, never manually; release gate approval requires readiness APPROVED or WITH WARNINGS', () => {
  const { dir, script } = cliFixture();
  try {
    writeJson(dir, 'req.json', { text: 'r', kind: 'functional', priority: 'must', acceptance: ['a'] });
    runEngine(['req', 'add', '--input', 'req.json'], { cwd: dir });
    runEngine(['contract', 'answer', 'q01', '--status', 'answered', '--summary', 'x'], { cwd: dir });
    assert.equal(runEngine(['approve', 'scope', '--statement', 'yes'], { cwd: dir }).status, 0);
    writeJson(dir, 'patch.json', { requirements: ['REQ-001'] });
    assert.equal(runEngine(['approve', 'release', '--statement', 'ship it'], { cwd: dir }).status, 2);
    runEngine(['evidence', 'run', '--task', 'T-001', '--', 'node', '-e', script], { cwd: dir });
    runEngine(['task', 'complete', 'T-001'], { cwd: dir });
    let r = runEngine(['quality', 'readiness', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.json.status, 'NOT READY', JSON.stringify(r.json));
    assert.ok(r.json.blockers.some(b => /requirements/.test(b)), r.json.blockers.join('|'));
    let s = readDelivery(dir, 'd1');
    assert.equal(s.contract.q08.computed, true);
    assert.equal(s.acceptance.releaseReadiness, 'NOT READY');
    assert.equal(runEngine(['contract', 'answer', 'q08', '--status', 'answered', '--summary', 'fine'], { cwd: dir }).status, 2);
    assert.equal(runEngine(['task', 'update', 'T-001', '--input', 'patch.json'], { cwd: dir }).status, 0);
    r = runEngine(['quality', 'readiness', '--json'], { cwd: dir });
    assert.equal(r.json.status, 'APPROVED', JSON.stringify(r.json));
    const a = runEngine(['approve', 'release', '--statement', 'ship it'], { cwd: dir });
    assert.equal(a.status, 0, a.stderr);
  } finally { cleanup(dir); }
});

test('a challenge completes without q10; a small feature (q10 optional) still needs it or a deferral', () => {
  const dir = makeRepo({ 'package.json': '{"name":"app"}' });
  try {
    assert.equal(runEngine(['challenge', 'start', 'Cup', '--deadline', '+3h', '--kind', 'algorithmic', '--id', 'cup'], { cwd: dir }).status, 0);
    const r = runEngine(['delivery', 'complete'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    const s = readDelivery(dir, 'cup');
    assert.equal(s.status, 'completed');
    assert.equal(s.contract.q10.status, 'unanswered', 'not marked deferred');
  } finally { cleanup(dir); }
  const ctx = testCtx();
  const small = lib('small');
  assert.ok(small.contractDepth.optional.includes('q10'));
  assert.throws(() => completeDelivery(small, {}, ctx), /q10/);
});

test('delivery complete refused until tasks done and q10 answered or retro deferred with reason', () => {
  const ctx = testCtx();
  const s = lib('standard');
  addTask(s, { title: 'a', owner: 'x', kind: 'analysis', acceptance: ['a'], verification: [] }, ctx);
  assert.throws(() => completeDelivery(s, {}, ctx), /T-001/);
  s.tasks[0].status = 'done';
  assert.throws(() => completeDelivery(s, {}, ctx), /q10/);
  completeDelivery(s, { deferRetroReason: 'Retro scheduled with client next week' }, ctx);
  assert.equal(s.status, 'completed');
  assert.equal(s.contract.q10.status, 'n/a');
});
