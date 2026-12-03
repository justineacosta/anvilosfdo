import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { testCtx, makeDir, cleanup, writeFile, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { answer } from '../../plugins/anvilos-core/engine/lib/contract.mjs';
import { addTask } from '../../plugins/anvilos-core/engine/lib/tasks.mjs';
import { addRequirement } from '../../plugins/anvilos-core/engine/lib/requirements.mjs';
import { approve, approvalStatus, gatePrerequisites, acceptClient } from '../../plugins/anvilos-core/engine/lib/approvals.mjs';

function delivery(size = 'standard') {
  const classification = { type: 'feature', size, risk: 'medium', greenfield: false, layers: [] };
  return newDelivery({ id: 'd1', title: 'T', request: 'R', classification, ...classify(classification, defaultConfig()), autonomy: 3, budgetLimits: { agentDispatches: 40, retriesPerTask: 3, parallelWriters: 3 } }, testCtx());
}
const stubRegistry = (known) => ({ installedStatus: 'known', entries: known.map(q => ({ qualifiedName: q, name: q.split(':')[1], kind: 'agent', plugin: q.split(':')[0], source: 'bundled' })), overlaps: [] });
const req = { text: 'r', kind: 'functional', priority: 'must', acceptance: ['a'] };

function withReports(dir, qs) {
  for (const q of qs) writeFile(dir, `.anvilos/deliveries/d1/reports/${q}.md`, `# ${q}`);
}

test('scope approval refused until q01/q02 answered and a requirement exists', () => {
  const dir = makeDir();
  try {
    const ctx = testCtx({ projectDir: dir });
    const s = delivery();
    assert.throws(() => approve(s, { gate: 'scope', decision: 'approved', statement: 'yes' }, ctx), (e) => e.code === 'RULE_APPROVAL' && /q01/.test(e.message) && /q02/.test(e.message) && /requirement/.test(e.message));
    withReports(dir, ['q01', 'q02']);
    answer(s, { q: 'q01', status: 'answered', report: 'reports/q01.md' }, ctx);
    answer(s, { q: 'q02', status: 'answered', report: 'reports/q02.md' }, ctx);
    addRequirement(s, req, ctx);
    approve(s, { gate: 'scope', decision: 'approved', statement: 'yes, approved' }, ctx);
    assert.equal(approvalStatus(s).find(a => a.gate === 'scope').status, 'approved');
  } finally { cleanup(dir); }
});

test('scope approval approves requirements and creates baseline v1', () => {
  const ctx = testCtx();
  const s = delivery('small');
  addRequirement(s, req, ctx);
  answer(s, { q: 'q01', status: 'answered', summary: 'x' }, ctx);
  approve(s, { gate: 'scope', decision: 'approved', statement: 'approved', outOfScope: ['mobile app'] }, ctx);
  assert.equal(s.requirements[0].status, 'approved');
  assert.deepEqual(s.scope.baselines[0], { version: 1, approvedBy: 'APR-001', requirements: ['REQ-001'], outOfScope: ['mobile app'], at: s.scope.baselines[0].at });
  assert.equal(s.approvals[0].statement, 'approved');
  assert.equal(s.approvals[0].recordedBy, 'test');
});

test('approval without statement refused', () => {
  assert.throws(() => approve(delivery(), { gate: 'scope', decision: 'approved', statement: ' ' }, testCtx()), { code: 'RULE_APPROVAL' });
  assert.throws(() => approve(delivery(), { gate: 'scope', decision: 'approved' }, testCtx()), /statement/);
});

test('gate not in delivery gate set refused', () => {
  assert.throws(() => approve(delivery('small'), { gate: 'architecture', decision: 'approved', statement: 'ok' }, testCtx()), /not a gate of this delivery/);
});

test('implementation gate requires traced requirements, valid graph, known owners', () => {
  const dir = makeDir();
  try {
    const ctx = testCtx({ projectDir: dir, registry: stubRegistry(['anvilos-engineering:backend-engineer']) });
    const s = delivery();
    withReports(dir, ['q01', 'q02', 'q03', 'q04', 'q05', 'q06', 'q07']);
    for (const q of ['q01', 'q02']) answer(s, { q, status: 'answered', report: `reports/${q}.md` }, ctx);
    addRequirement(s, req, ctx);
    approve(s, { gate: 'scope', decision: 'approved', statement: 'ok' }, ctx);
    for (const q of ['q03', 'q04', 'q05', 'q06', 'q07']) answer(s, { q, status: 'answered', report: `reports/${q}.md` }, ctx);
    addTask(s, { title: 'x', owner: 'anvilos-x:ghost', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: ['npm test'], dependsOn: ['T-009'] }, ctx);
    const pre = gatePrerequisites(s, 'implementation', ctx);
    assert.ok(pre.unmet.some(r => /REQ-001/.test(r)), pre.unmet.join('|'));
    assert.ok(pre.unmet.some(r => /T-009/.test(r)));
    assert.ok(pre.unmet.some(r => /anvilos-x:ghost/.test(r)));
    assert.ok(pre.unmet.some(r => /risk/.test(r)));
    s.tasks[0].owner = 'anvilos-engineering:backend-engineer';
    s.tasks[0].dependsOn = [];
    s.tasks[0].requirements = ['REQ-001'];
    s.noMaterialRisks = { statement: 'Tiny change', at: 'now' };
    assert.deepEqual(gatePrerequisites(s, 'implementation', ctx).unmet, []);
    approve(s, { gate: 'implementation', decision: 'approved', statement: 'go ahead' }, ctx);
    const unknownCtx = { ...ctx, registry: { ...stubRegistry([]), installedStatus: 'unknown' } };
    const pre2 = gatePrerequisites(s, 'implementation', unknownCtx);
    assert.ok(pre2.unmet.some(r => /backend-engineer/.test(r)) === false);
    assert.ok(pre2.warnings.some(w => /backend-engineer/.test(w)));
  } finally { cleanup(dir); }
});

test('implementation approval goes stale when a task is added afterwards', () => {
  const ctx = testCtx({ registry: stubRegistry(['a:b']) });
  const s = delivery('small');
  s.gates = ['scope', 'implementation', 'release'];
  addRequirement(s, req, ctx);
  answer(s, { q: 'q01', status: 'answered', summary: 'x' }, ctx);
  answer(s, { q: 'q03', status: 'answered', summary: 'x' }, ctx);
  answer(s, { q: 'q07', status: 'answered', summary: 'x' }, ctx);
  approve(s, { gate: 'scope', decision: 'approved', statement: 'ok' }, ctx);
  addTask(s, { title: 'x', owner: 'a:b', kind: 'implementation', ownedPaths: ['src/**'], requirements: ['REQ-001'], acceptance: ['a'], verification: ['npm test'] }, ctx);
  approve(s, { gate: 'implementation', decision: 'approved', statement: 'ok' }, ctx);
  assert.equal(approvalStatus(s).find(a => a.gate === 'implementation').status, 'approved');
  addTask(s, { title: 'y', owner: 'a:b', kind: 'implementation', ownedPaths: ['lib/**'], requirements: ['REQ-001'], acceptance: ['a'], verification: ['npm test'] }, ctx);
  assert.equal(approvalStatus(s).find(a => a.gate === 'implementation').status, 'stale');
});

test('release approval refused while readiness is not computed or not approved', () => {
  const ctx = testCtx();
  const s = delivery('small');
  assert.throws(() => approve(s, { gate: 'release', decision: 'approved', statement: 'ship' }, ctx), /readiness/);
  assert.throws(() => approve(s, { gate: 'release', decision: 'approved', statement: 'ship' }, { ...ctx, readiness: { status: 'NOT READY' } }), /NOT READY/);
});

test('rejection is recorded without prerequisites', () => {
  const s = delivery();
  approve(s, { gate: 'scope', decision: 'rejected', statement: 'No — too broad' }, testCtx());
  assert.equal(approvalStatus(s).find(a => a.gate === 'scope').status, 'rejected');
});

test('operation approvals are scoped to op and target', () => {
  const s = delivery();
  assert.throws(() => approve(s, { op: 'deploy', decision: 'approved', statement: 'ok' }, testCtx()), /target/);
  approve(s, { op: 'deploy', target: 'staging', decision: 'approved', statement: 'deploy to staging is fine' }, testCtx());
  assert.equal(s.approvals[0].op, 'deploy');
  assert.equal(s.approvals[0].target, 'staging');
});

test('security waiver refused with open critical finding; docs waiver recorded', () => {
  const s = delivery();
  s.evidence.push({ id: 'EV-001', kind: 'review', gate: 'security', producedBy: 'anvilos-quality:security-reviewer', relatesTo: [], findings: [{ id: 'F1', title: 'SQLi', severity: 'critical', status: 'open' }] });
  assert.throws(() => approve(s, { waiver: 'security', decision: 'approved', statement: 'waive' }, testCtx()), /critical/);
  approve(s, { waiver: 'docs', decision: 'approved', statement: 'docs later' }, testCtx());
  assert.equal(s.approvals.at(-1).waiver, 'docs');
});

test('client acceptance recorded separately from engineering completion', () => {
  const s = delivery();
  assert.throws(() => acceptClient(s, '', testCtx()), { code: 'RULE_APPROVAL' });
  acceptClient(s, 'Client signed off in the review call', testCtx());
  assert.equal(s.acceptance.client, 'accepted');
  assert.equal(s.acceptance.engineering, 'pending');
});

test('cli: approve writes a checkpoint; approvals lists status', () => {
  const dir = makeDir();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir, env: { ANVILOS_PLUGINS_HOME: dir } });
    writeFile(dir, 'r.json', JSON.stringify(req));
    runEngine(['req', 'add', '--input', 'r.json'], { cwd: dir });
    runEngine(['contract', 'answer', 'q01', '--status', 'answered', '--summary', 'x'], { cwd: dir });
    assert.equal(runEngine(['approve', 'scope'], { cwd: dir }).status, 1);
    const a = runEngine(['approve', 'scope', '--statement', 'Yes'], { cwd: dir, env: { ANVILOS_PLUGINS_HOME: dir } });
    assert.equal(a.status, 0, a.stderr);
    const cps = readdirSync(path.join(dir, '.anvilos', 'deliveries', 'd1', 'checkpoints'));
    assert.deepEqual(cps, ['001-scope-approved.json']);
    const l = runEngine(['approvals', '--json'], { cwd: dir });
    assert.equal(l.json.gates.find(g => g.gate === 'scope').status, 'approved');
    assert.equal(runEngine(['accept', '--client', '--statement', 'signed'], { cwd: dir }).status, 0);
    assert.equal(readDelivery(dir, 'd1').acceptance.client, 'accepted');
  } finally { cleanup(dir); }
});
