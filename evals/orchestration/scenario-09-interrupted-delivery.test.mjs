// Scenario 09 — Interrupted delivery: persistent state, recovery, context reconstruction, task resumption, no duplicate work.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { makeRepo, cleanup, engine, task, result, verifyArgv, writeFile, commitAll } from './_harness.mjs';

test('scenario 09: reconcile finds the interrupted task and stale evidence without re-running anything', () => {
  const dir = makeRepo({ 'src/app.js': 'FIXED v1\n', 'lib/x.js': 'x\n' });
  const E = engine(dir);
  try {
    E.ok(['delivery', 'init', 'resumable', '--type', 'bug-fix', '--size', 'small']);
    E.ok(['task', 'add'], task());
    const marker = "require('fs').writeFileSync('MARKER','ran')";
    E.ok(['task', 'add'], task({ title: 'Second', ownedPaths: ['lib/**'], verification: [`node -e ${marker}`] }));
    E.ok(['task', 'start', 'T-001']);
    E.ok(['evidence', 'run', '--task', 'T-001', ...verifyArgv()]);
    E.ok(['task', 'submit', 'T-001', '--result', '-'], result(['src/app.js']));
    E.ok(['task', 'complete', 'T-001']);
    E.ok(['checkpoint', 'before interruption']);
    E.ok(['task', 'start', 'T-002']);
    // --- session ends; someone edits a completed task's file and commits ---
    writeFile(dir, 'src/app.js', 'FIXED v1 but edited later\n');
    commitAll(dir, 'post-interruption edit');
    // --- new session ---
    assert.match(E.ok(['status', '--brief']).stdout, /in_progress 1/);
    const r = E.json(['recover', 'reconcile']);
    assert.deepEqual(r.findings.map(f => f.kind).sort(), ['evidence-stale', 'head-moved', 'task-interrupted']);
    assert.equal(r.earliestInvalidPhase, '06-implementation');
    assert.equal(existsSync(path.join(dir, 'MARKER')), false, 'reconcile must not run verification commands');
    E.ok(['task', 'submit', 'T-002', '--result', '-'], result(['lib/x.js']));
    assert.equal(E.code(['task', 'complete', 'T-002']), 2, 'no evidence for T-002 yet');
    E.ok(['evidence', 'run', '--task', 'T-002', '--', 'node', '-e', marker]);
    E.ok(['task', 'complete', 'T-002']);
    assert.equal(E.json(['quality', 'evaluate', 'tests']).tests.status, 'BLOCKED', 'T-001 evidence is stale until re-run');
    E.ok(['evidence', 'run', '--task', 'T-001', ...verifyArgv()]);
    assert.equal(E.json(['quality', 'evaluate', 'tests']).tests.status, 'PASS');
  } finally { E.done(); cleanup(dir); }
});
