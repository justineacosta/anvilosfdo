import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { makeRepo, cleanup, writeFile, writeJson, commitAll, runEngine, readDelivery } from '../helpers/fixture.mjs';

const SCRIPT = "process.exit(require('fs').readFileSync('src/a.js','utf8').includes('ok')?0:1)";

function setup() {
  const dir = makeRepo({ 'src/a.js': 'ok', 'README.md': 'hi' });
  runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
  writeJson(dir, 't.json', { title: 'Fix', owner: 'dev', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: [`node -e ${SCRIPT}`] });
  runEngine(['task', 'add', '--input', 't.json'], { cwd: dir });
  commitAll(dir, 'anvilos state');
  return dir;
}
const kinds = (r) => r.json.findings.map(f => f.kind).sort();

test('reconcile on untouched delivery reports no findings', () => {
  const dir = setup();
  try {
    const r = runEngine(['recover', 'reconcile', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.json.findings, []);
    assert.equal(r.json.earliestInvalidPhase, null);
    assert.ok(readDelivery(dir, 'd1').history.some(h => h.event === 'recover.reconciled'));
  } finally { cleanup(dir); }
});

test('reconcile detects interrupted task, stale evidence after edit, missing log, head moved', () => {
  const dir = setup();
  try {
    runEngine(['task', 'start', 'T-001'], { cwd: dir });
    writeJson(dir, 'r.json', { status: 'complete', filesChanged: ['src/a.js'] });
    runEngine(['evidence', 'run', '--task', 'T-001', '--', 'node', '-e', SCRIPT], { cwd: dir });
    runEngine(['task', 'submit', 'T-001', '--result', 'r.json'], { cwd: dir });
    assert.equal(runEngine(['task', 'complete', 'T-001'], { cwd: dir }).status, 0);
    assert.equal(runEngine(['checkpoint', 'before break'], { cwd: dir }).status, 0);
    writeFile(dir, 'src/a.js', 'ok edited after completion');
    commitAll(dir, 'later edit');
    rmSync(path.join(dir, '.anvilos/deliveries/d1/evidence/EV-001.log'));
    runEngine(['task', 'add', '--input', '-'], { cwd: dir, input: JSON.stringify({ title: 'More', owner: 'dev', kind: 'implementation', ownedPaths: ['lib/**'], acceptance: ['a'], verification: ['npm test'] }) });
    runEngine(['task', 'start', 'T-002'], { cwd: dir });
    const r = runEngine(['recover', 'reconcile', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(kinds(r), ['evidence-missing', 'evidence-stale', 'head-moved', 'task-interrupted']);
    assert.equal(r.json.earliestInvalidPhase, '06-implementation');
    assert.ok(r.json.nextActions.length >= 3);
    assert.equal(r.json.lastCheckpoint.path, 'checkpoints/001-before-break.json');
  } finally { cleanup(dir); }
});

test('reconcile reports unowned dirty files as scope creep', () => {
  const dir = setup();
  try {
    writeFile(dir, 'src/a.js', 'ok changed');
    writeFile(dir, 'config/secret-ish.yml', 'x');
    const r = runEngine(['recover', 'reconcile', '--json'], { cwd: dir });
    const f = r.json.findings.find(x => x.kind === 'unowned-changes');
    assert.ok(f, JSON.stringify(r.json));
    assert.match(f.message, /config\/secret-ish\.yml/);
    assert.doesNotMatch(f.message, /src\/a\.js/);
  } finally { cleanup(dir); }
});

test('reconcile flags stale approvals and contract answers after a change request', () => {
  const dir = setup();
  try {
    writeJson(dir, 'req.json', { text: 'r', kind: 'functional', priority: 'must', acceptance: ['a'] });
    runEngine(['req', 'add', '--input', 'req.json'], { cwd: dir });
    runEngine(['contract', 'answer', 'q01', '--status', 'answered', '--summary', 'x'], { cwd: dir });
    runEngine(['approve', 'scope', '--statement', 'ok'], { cwd: dir });
    writeJson(dir, 'cr.json', { description: 'd', justification: 'j', requirements: [] });
    runEngine(['cr', 'add', '--input', 'cr.json'], { cwd: dir });
    runEngine(['cr', 'approve', 'CR-001', '--statement', 'fine'], { cwd: dir });
    commitAll(dir, 'state');
    const r = runEngine(['recover', 'reconcile', '--json'], { cwd: dir });
    assert.ok(kinds(r).includes('approval-stale'));
    assert.ok(kinds(r).includes('contract-stale'));
    assert.equal(r.json.earliestInvalidPhase, '00-intake');
  } finally { cleanup(dir); }
});

test('reconcile never runs task verification commands', () => {
  const dir = makeRepo({ 'src/a.js': 'x' });
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
    const marker = path.join(dir, 'MARKER');
    writeJson(dir, 't.json', { title: 'x', owner: 'dev', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: [`node -e require('fs').writeFileSync('MARKER','1')`] });
    runEngine(['task', 'add', '--input', 't.json'], { cwd: dir });
    runEngine(['task', 'start', 'T-001'], { cwd: dir });
    runEngine(['recover', 'reconcile'], { cwd: dir });
    assert.equal(existsSync(marker), false);
  } finally { cleanup(dir); }
});
