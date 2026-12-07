// Scenario 14 — Cost or resource limit: configured limits are enforced and work is safely paused and escalated.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, engine, task, writeJson } from './_harness.mjs';

test('scenario 14: the third dispatch over a limit of two pauses the delivery until the user resumes it', () => {
  const dir = makeRepo({ 'src/app.js': 'x\n' });
  writeJson(dir, '.anvilos/config.json', { budgets: { small: { agentDispatches: 2 } } });
  const E = engine(dir);
  try {
    E.ok(['delivery', 'init', 'budgeted', '--type', 'bug-fix', '--size', 'small']);
    E.ok(['task', 'add'], task());
    E.ok(['budget', 'dispatch', '--agent', 'anvilos-core:codebase-scout']);
    E.ok(['budget', 'dispatch', '--agent', 'anvilos-engineering:backend-engineer', '--task', 'T-001']);
    const third = E.run(['budget', 'dispatch', '--agent', 'anvilos-quality:code-reviewer']);
    assert.equal(third.status, 3);
    assert.match(third.stderr, /delivery paused/);
    const s = E.state('budgeted');
    assert.equal(s.status, 'paused');
    assert.ok(s.history.some(h => h.event === 'budget.breached'));
    assert.ok(s.nextActions[0].startsWith('Escalate to the user'));
    assert.equal(E.code(['task', 'start', 'T-001']), 2, 'no work while paused');
    assert.equal(E.code(['budget', 'dispatch', '--agent', 'x']), 2, 'no dispatch while paused');
    E.ok(['delivery', 'resume']);
    E.ok(['task', 'start', 'T-001']);
  } finally { E.done(); cleanup(dir); }
});
