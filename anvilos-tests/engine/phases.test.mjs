import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, makeDir, cleanup, writeFile, writeJson, runEngine, readDelivery, testCtx } from '../helpers/fixture.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { setPhase, autoAdvance } from '../../plugins/anvilos-core/engine/lib/phases.mjs';

const phaseOf = (s, id) => s.phases.find(p => p.id === id).status;
function lib(type = 'feature', size = 'standard') {
  const classification = { type, size, risk: 'low', greenfield: false, layers: [] };
  return newDelivery({ id: 'd1', title: 'T', request: 'R', classification, ...classify(classification, defaultConfig()), autonomy: 3, budgetLimits: { agentDispatches: 40, retriesPerTask: 3, parallelWriters: 3 } }, testCtx());
}

test('setPhase validates id, status and skip reason, and moves the pointer', () => {
  const ctx = testCtx();
  const s = lib();
  assert.throws(() => setPhase(s, '99-nope', 'completed', null, ctx), { code: 'USAGE' });
  assert.throws(() => setPhase(s, '00-intake', 'weird', null, ctx), { code: 'USAGE' });
  assert.throws(() => setPhase(s, '01-discovery', 'skipped', '', ctx), /reason/);
  setPhase(s, '00-intake', 'completed', null, ctx);
  assert.equal(s.phase, '01-discovery');
  setPhase(s, '01-discovery', 'skipped', 'Discovery done in a previous delivery', ctx);
  assert.equal(phaseOf(s, '01-discovery'), 'skipped');
  assert.equal(s.phases.find(p => p.id === '01-discovery').skipReason, 'Discovery done in a previous delivery');
  assert.equal(s.phase, '02-requirements');
});

test('autoAdvance only moves forward and never overrides a deliberate skip or block', () => {
  const ctx = testCtx();
  const s = lib();
  setPhase(s, '01-discovery', 'skipped', 'not needed', ctx);
  autoAdvance(s, '02-requirements', null, ctx);
  assert.equal(phaseOf(s, '00-intake'), 'completed');
  assert.equal(phaseOf(s, '01-discovery'), 'skipped');
  assert.equal(phaseOf(s, '02-requirements'), 'completed');
  autoAdvance(s, '05-planning', '06-implementation', ctx);
  assert.equal(phaseOf(s, '06-implementation'), 'in_progress');
  assert.equal(s.phase, '06-implementation');
  autoAdvance(s, '01-discovery', null, ctx);
  assert.equal(phaseOf(s, '06-implementation'), 'in_progress', 'no regression');
});

test('cli: phases advance through a real delivery and close on completion', () => {
  const dir = makeRepo({ 'src/app.js': 'FIXED\n' });
  try {
    const E = (args, input) => runEngine(input === undefined ? args : [...args, '--input', '-'], { cwd: dir, input: input === undefined ? undefined : JSON.stringify(input) });
    const st = () => readDelivery(dir, 'd1');
    E(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small']);
    assert.equal(st().phase, '00-intake');
    E(['req', 'add'], { text: 'r', kind: 'functional', priority: 'must', acceptance: ['a'] });
    for (const q of ['q01', 'q03', 'q07']) E(['contract', 'answer', q, '--status', 'answered', '--summary', 'x']);
    E(['approve', 'scope', '--statement', 'ok']);
    assert.equal(phaseOf(st(), '00-intake'), 'completed');
    assert.equal(phaseOf(st(), '01-discovery'), 'completed');
    E(['task', 'add'], { title: 't', owner: 'dev', kind: 'implementation', ownedPaths: ['src/**'], requirements: ['REQ-001'], acceptance: ['a'], verification: ['node -e 0'] });
    E(['task', 'start', 'T-001']);
    assert.equal(st().phase, '06-implementation');
    E(['task', 'submit', 'T-001', '--result', '-'], { status: 'complete', filesChanged: ['src/app.js'] });
    E(['evidence', 'run', '--task', 'T-001', '--', 'node', '-e', '0']);
    E(['task', 'complete', 'T-001']);
    E(['quality', 'readiness']);
    assert.equal(phaseOf(st(), '06-implementation'), 'completed');
    assert.equal(phaseOf(st(), '07-qa'), 'completed', 'readiness APPROVED completes QA');
    E(['approve', 'release', '--statement', 'ship']);
    assert.equal(st().phase, '10-handoff');
    E(['contract', 'answer', 'q10', '--status', 'answered', '--summary', 'lessons']);
    assert.equal(E(['delivery', 'complete']).status, 0);
    const final = st();
    assert.ok(final.phases.every(p => ['completed', 'skipped'].includes(p.status)), JSON.stringify(final.phases));
    assert.match(E(['status', '--brief']).stdout, /phase 10-handoff/);
  } finally { cleanup(dir); }
});

test('cli: delivery phase sets a phase; completion skips unreached phases with a reason', () => {
  const dir = makeDir();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'feature', '--size', 'standard'], { cwd: dir });
    assert.equal(runEngine(['delivery', 'phase', '01-discovery', '--status', 'skipped'], { cwd: dir }).status, 1, 'skip needs --reason');
    assert.equal(runEngine(['delivery', 'phase', '01-discovery', '--status', 'skipped', '--reason', 'known codebase'], { cwd: dir }).status, 0);
    runEngine(['contract', 'answer', 'q10', '--status', 'n/a', '--reason', 'x'], { cwd: dir });
    runEngine(['delivery', 'complete', '--defer-retro', 'retro next week'], { cwd: dir });
    const s = readDelivery(dir, 'd1');
    const req = s.phases.find(p => p.id === '02-requirements');
    assert.equal(req.status, 'skipped');
    assert.match(req.skipReason, /not reached/);
    assert.equal(s.phases.find(p => p.id === '01-discovery').skipReason, 'known codebase');
  } finally { cleanup(dir); }
});
