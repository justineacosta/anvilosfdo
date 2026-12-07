// Scenario 11 — Conflicting parallel agents: task ownership, file conflict detection, integration controls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, engine, task, result } from './_harness.mjs';

test('scenario 11: overlapping writers are refused unless both are isolated; out-of-scope edits are flagged', () => {
  const dir = makeRepo({ 'src/checkout/a.js': 'a\n', 'src/auth/b.js': 'b\n' });
  const E = engine(dir);
  try {
    E.ok(['delivery', 'init', 'parallel', '--type', 'feature', '--size', 'standard']);
    E.ok(['task', 'add'], task({ title: 'Checkout', ownedPaths: ['src/checkout/**'] }));
    E.ok(['task', 'add'], task({ title: 'Checkout totals', ownedPaths: ['src/checkout/totals.js'] }));
    E.ok(['task', 'add'], task({ title: 'Auth', ownedPaths: ['src/auth/**'] }));
    assert.deepEqual(E.json(['task', 'plan']).batches, [['T-001', 'T-002', 'T-003']]);
    E.ok(['task', 'start', 'T-001']);
    const clash = E.run(['task', 'start', 'T-002']);
    assert.equal(clash.status, 2);
    assert.match(clash.stderr, /overlap active task T-001/);
    E.ok(['task', 'start', 'T-003']);
    E.ok(['task', 'submit', 'T-003', '--result', '-'], result(['src/auth/b.js', 'src/checkout/a.js']));
    const s = E.state('parallel');
    assert.ok(s.issues.some(i => /T-003 changed files outside its owned paths: src\/checkout\/a\.js/.test(i)));
    assert.deepEqual(s.tasks[2].result.outOfScope, ['src/checkout/a.js']);
    E.ok(['task', 'fail', 'T-001', '--reason', 're-plan with isolation']);
    E.ok(['task', 'start', 'T-001', '--isolation', 'worktree']);
    E.ok(['task', 'start', 'T-002', '--isolation', 'worktree']);
    assert.equal(E.state('parallel').tasks.filter(t => t.status === 'in_progress').length, 2);
  } finally { E.done(); cleanup(dir); }
});
