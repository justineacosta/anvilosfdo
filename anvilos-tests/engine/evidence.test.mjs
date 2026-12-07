import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { testCtx, makeRepo, makeDir, cleanup, writeFile, writeJson, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { recordEvidence, addArtifact, setArtifactUrl, latestEvidenceFor, capLog, updateFinding } from '../../plugins/anvilos-core/engine/lib/evidence.mjs';
import { fingerprint } from '../../plugins/anvilos-core/engine/lib/paths.mjs';

function delivery() {
  const classification = { type: 'feature', size: 'standard', risk: 'medium', greenfield: false, layers: [] };
  return newDelivery({ id: 'd1', title: 'T', request: 'R', classification, ...classify(classification, defaultConfig()), autonomy: 3, budgetLimits: { agentDispatches: 40, retriesPerTask: 3, parallelWriters: 3 } }, testCtx());
}
const node = process.execPath;
function initWithTask(dir) {
  runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
  writeJson(dir, 't.json', { title: 'Fix', owner: 'x', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: ['npm test'] });
  runEngine(['task', 'add', '--input', 't.json'], { cwd: dir });
}

test('evidence run records exit code, result and log for passing and failing commands', () => {
  const dir = makeRepo({ 'src/a.js': '1' });
  try {
    initWithTask(dir);
    const ok = runEngine(['evidence', 'run', '--task', 'T-001', '--kind', 'test', '--json', '--', node, '-e', 'console.log("all good")'], { cwd: dir });
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(ok.json.result, 'executed-passed');
    assert.equal(ok.json.exitCode, 0);
    assert.equal(ok.json.log, 'evidence/EV-001.log');
    assert.match(readFileSync(path.join(dir, '.anvilos/deliveries/d1/evidence/EV-001.log'), 'utf8'), /all good/);
    const bad = runEngine(['evidence', 'run', '--task', 'T-001', '--json', '--', node, '-e', 'process.exit(1)'], { cwd: dir });
    assert.equal(bad.status, 0, 'recording a failed command is not an engine error');
    assert.equal(bad.json.result, 'executed-failed');
    assert.equal(bad.json.exitCode, 1);
    const s = readDelivery(dir, 'd1');
    assert.deepEqual(s.tasks[0].evidence, ['EV-001', 'EV-002']);
    assert.equal(s.evidence[0].fingerprint, fingerprint(dir, ['src/**']));
    assert.match(s.evidence[0].gitHead, /^[0-9a-f]{40}$/);
    assert.ok(!('output' in s.evidence[0]));
  } finally { cleanup(dir); }
});

test('evidence run redacts secrets in stored log', () => {
  const dir = makeDir();
  try {
    initWithTask(dir);
    const token = 'ghp_' + 'a'.repeat(36);
    const r = runEngine(['evidence', 'run', '--json', '--', node, '-e', `console.log("${token}")`], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    const log = readFileSync(path.join(dir, '.anvilos/deliveries/d1/evidence/EV-001.log'), 'utf8');
    assert.ok(!log.includes(token));
    assert.ok(log.includes('[REDACTED]'));
    assert.ok(!readFileSync(path.join(dir, '.anvilos/deliveries/d1/delivery.json'), 'utf8').includes(token));
  } finally { cleanup(dir); }
});

test('log capped at 64 KB with marker', () => {
  const big = 'x'.repeat(70000);
  const out = capLog(big);
  assert.ok(Buffer.byteLength(out) <= 65536 + 64);
  assert.ok(out.endsWith('\n[anvilos: log truncated at 64 KB]\n'));
  assert.equal(capLog('short'), 'short');
});

test('evidence run without a command is a usage error; missing executable recorded as failed', () => {
  const dir = makeDir();
  try {
    initWithTask(dir);
    assert.equal(runEngine(['evidence', 'run'], { cwd: dir }).status, 1);
    const r = runEngine(['evidence', 'run', '--json', '--', 'definitely-not-a-real-binary-xyz'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.json.result, 'executed-failed');
  } finally { cleanup(dir); }
});

test('fingerprint stable across CRLF git output', () => {
  const dir = makeRepo({ 'src/a.js': 'line1\r\nline2\r\n', 'src/b c.js': 'x' });
  try {
    const f = fingerprint(dir, ['src/**']);
    assert.equal(fingerprint(dir, ['src\\**']), f);
    writeFile(dir, 'src/a.js', 'line1\r\nchanged\r\n');
    assert.notEqual(fingerprint(dir, ['src/**']), f);
  } finally { cleanup(dir); }
});

test('manual executed result refused; review evidence with findings recorded', () => {
  const ctx = testCtx();
  const s = delivery();
  assert.throws(() => recordEvidence(s, { kind: 'manual', summary: 'tests pass', result: 'executed-passed' }, ctx), (e) => e.code === 'RULE_EVIDENCE' && /evidence run/.test(e.message));
  assert.throws(() => recordEvidence(s, { kind: 'review', summary: 's', findings: [{ title: 'x', severity: 'urgent', status: 'open' }] }, ctx), /severity/);
  recordEvidence(s, { kind: 'review', gate: 'security', summary: 'Reviewed auth', producedBy: 'anvilos-quality:security-reviewer', findings: [{ title: 'Missing rate limit', severity: 'medium', status: 'open' }] }, ctx);
  const e = s.evidence[0];
  assert.equal(e.result, 'reviewed');
  assert.equal(e.findings[0].id, 'EV-001-F1');
  updateFinding(s, 'EV-001', 'EV-001-F1', 'resolved', 'Added limiter', ctx);
  assert.equal(s.evidence[0].findings[0].status, 'resolved');
  assert.equal(s.evidence[0].findings[0].resolvedBy, 'test');
});

test('design-mockup artifact adds design gate and url can be stored', () => {
  const ctx = testCtx();
  const s = delivery();
  assert.ok(!s.gates.includes('design'));
  addArtifact(s, { name: 'Checkout option A/B', type: 'design-mockup', path: 'reports/mockup.html', origin: 'plan-canvas', requirements: [] }, ctx);
  assert.ok(s.gates.includes('design'));
  assert.equal(s.artifacts[0].id, 'ART-001');
  assert.equal(s.artifacts[0].version, 1);
  setArtifactUrl(s, 'ART-001', 'https://claude.ai/artifact/abc', ctx);
  assert.equal(s.artifacts[0].url, 'https://claude.ai/artifact/abc');
  assert.throws(() => addArtifact(s, { name: 'x', type: 'banana', path: 'p' }, ctx), /type/);
});

test('latestEvidenceFor matches task and normalized command', () => {
  const s = delivery();
  s.evidence.push({ id: 'EV-001', kind: 'test', command: ['npm', 'test'], verificationKey: 'npm test', relatesTo: ['T-001'], result: 'executed-failed' });
  s.evidence.push({ id: 'EV-002', kind: 'test', command: ['npm', 'test'], verificationKey: 'npm test', relatesTo: ['T-001'], result: 'executed-passed' });
  assert.equal(latestEvidenceFor(s, 'T-001', 'npm   test').id, 'EV-002');
  assert.equal(latestEvidenceFor(s, 'T-002', 'npm test'), null);
});
