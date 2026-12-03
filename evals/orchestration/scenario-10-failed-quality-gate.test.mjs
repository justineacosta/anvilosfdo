// Scenario 10 — Failed quality gate: failure detection, blocked status, remediation, retesting, status transitions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, engine, req, task, result, verifyArgv, writeFile } from './_harness.mjs';

test('scenario 10: failing test → FAILED gate, BLOCKED readiness, completion refused → fix → PASS → done', () => {
  const dir = makeRepo({ 'src/app.js': 'broken\n' });
  const E = engine(dir);
  try {
    E.ok(['delivery', 'init', 'gate-demo', '--type', 'bug-fix', '--size', 'small']);
    E.ok(['req', 'add'], req('It works'));
    E.ok(['contract', 'answer', 'q01', '--status', 'answered', '--summary', 'make it work']);
    E.ok(['approve', 'scope', '--statement', 'ok']);
    E.ok(['task', 'add'], task({ requirements: ['REQ-001'] }));
    E.ok(['task', 'start', 'T-001']);
    E.ok(['task', 'submit', 'T-001', '--result', '-'], result(['src/app.js']));
    assert.equal(E.json(['evidence', 'run', '--task', 'T-001', ...verifyArgv()]).result, 'executed-failed');
    assert.equal(E.json(['quality', 'evaluate', 'tests']).tests.status, 'FAILED');
    assert.equal(E.json(['quality', 'readiness']).status, 'BLOCKED');
    const c = E.run(['task', 'complete', 'T-001']);
    assert.equal(c.status, 2);
    assert.match(c.stderr, /failed/);
    E.ok(['task', 'fail', 'T-001', '--reason', 'regression check failed']);
    E.ok(['task', 'start', 'T-001']);
    writeFile(dir, 'src/app.js', 'FIXED\n');
    E.ok(['task', 'submit', 'T-001', '--result', '-'], result(['src/app.js']));
    assert.equal(E.json(['evidence', 'run', '--task', 'T-001', ...verifyArgv()]).result, 'executed-passed');
    assert.equal(E.json(['quality', 'evaluate', 'tests']).tests.status, 'PASS');
    E.ok(['task', 'complete', 'T-001']);
    const s = E.state('gate-demo');
    assert.equal(s.tasks[0].status, 'done');
    assert.equal(s.tasks[0].retries, 1);
    assert.equal(E.json(['quality', 'readiness']).status, 'APPROVED');
  } finally { E.done(); cleanup(dir); }
});
