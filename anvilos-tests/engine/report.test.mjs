import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { testCtx, makeRepo, makeDir, cleanup, writeJson, runEngine } from '../helpers/fixture.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { addTask } from '../../plugins/anvilos-core/engine/lib/tasks.mjs';
import { addRequirement } from '../../plugins/anvilos-core/engine/lib/requirements.mjs';
import { renderReport, writeReport, briefStatus, status } from '../../plugins/anvilos-core/engine/lib/report.mjs';
import { replaceGenerated } from '../../plugins/anvilos-core/engine/lib/markers.mjs';

function delivery() {
  const classification = { type: 'feature', size: 'standard', risk: 'medium', greenfield: false, layers: ['db'] };
  return newDelivery({ id: 'd1', title: 'Checkout discounts', request: 'Fix totals', classification, ...classify(classification, defaultConfig()), autonomy: 3, budgetLimits: { agentDispatches: 40, retriesPerTask: 3, parallelWriters: 3 } }, testCtx());
}

test('named generated blocks do not overwrite each other', () => {
  let md = replaceGenerated(null, 'impact facts', 'impact');
  md = replaceGenerated(md, 'report facts', 'report');
  md = replaceGenerated(md, 'impact v2', 'impact');
  assert.match(md, /impact v2/);
  assert.match(md, /report facts/);
  assert.doesNotMatch(md, /impact facts/);
});

test('writeReport preserves human text outside generated markers on re-render', () => {
  const dir = makeDir();
  try {
    const ctx = testCtx({ projectDir: dir });
    const s = delivery();
    addRequirement(s, { text: 'Totals include discounts', kind: 'functional', priority: 'must', acceptance: ['a'] }, ctx);
    const rel = writeReport(dir, s, 'q01', ctx);
    assert.equal(rel, 'reports/q01-scope.md');
    const file = path.join(dir, '.anvilos/deliveries/d1', rel);
    const first = readFileSync(file, 'utf8');
    assert.match(first, /# Q01 — What needs to be delivered\?/);
    assert.match(first, /REQ-001/);
    writeFileSync(file, first.replace('## Deliverables', '## Deliverables\n\nHUMAN NOTE: ship by Friday'));
    addRequirement(s, { text: 'Coupons too', kind: 'functional', priority: 'should', acceptance: ['b'] }, ctx);
    writeReport(dir, s, 'q01', ctx);
    const second = readFileSync(file, 'utf8');
    assert.match(second, /HUMAN NOTE: ship by Friday/);
    assert.match(second, /REQ-002/);
  } finally { cleanup(dir); }
});

test('q07 matrix distinguishes written, executed, passed', () => {
  const ctx = testCtx();
  const s = delivery();
  addRequirement(s, { text: 'r', kind: 'functional', priority: 'must', acceptance: ['a'] }, ctx);
  addTask(s, { title: 't', owner: 'dev', kind: 'implementation', ownedPaths: ['src/**'], requirements: ['REQ-001'], acceptance: ['a'], verification: ['npm test'] }, ctx);
  s.evidence.push({ id: 'EV-001', kind: 'written', result: 'written', summary: 'test file added', relatesTo: ['T-001'], producedBy: 'dev' });
  s.evidence.push({ id: 'EV-002', kind: 'test', command: ['npm', 'test'], verificationKey: 'npm test', result: 'executed-failed', relatesTo: ['T-001'] });
  s.evidence.push({ id: 'EV-003', kind: 'test', command: ['npm', 'test'], verificationKey: 'npm test', result: 'executed-passed', relatesTo: ['T-001'] });
  const md = renderReport(s, 'q07', ctx);
  assert.match(md, /\| REQ-001 \| T-001 \| `npm test` \| 1 \| 2 \| yes \(EV-003\) \|/);
  assert.match(md, /Tests written: 1 · executed: 2 · passed: 1 · failed: 1/);
});

test('q09 flags data layers as not assumed reversible', () => {
  assert.match(renderReport(delivery(), 'q09', testCtx()), /not assumed reversible/);
});

test('briefStatus is at most 25 lines and names next action', () => {
  const ctx = testCtx();
  const s = delivery();
  for (let i = 0; i < 40; i++) addTask(s, { title: `task ${i}`, owner: 'dev', kind: 'analysis', acceptance: ['a'], verification: [] }, ctx);
  s.nextActions = ['Answer q01'];
  const b = briefStatus(s, ctx);
  assert.ok(b.split('\n').length <= 25, b);
  assert.match(b, /Next: Answer q01/);
  assert.equal(status(s, ctx).tasks.counts.pending, 40);
});

test('cli: status --json and --brief; report render', () => {
  const dir = makeRepo({ 'a.txt': 'a' });
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small', '--title', 'Fix totals'], { cwd: dir });
    const j = runEngine(['status', '--json'], { cwd: dir });
    assert.equal(j.status, 0, j.stderr);
    assert.equal(j.json.deliveryId, 'd1');
    assert.deepEqual(j.json.contract.missing, ['q01', 'q03', 'q07', 'q08']);
    const b = runEngine(['status', '--brief'], { cwd: dir });
    assert.match(b.stdout, /Fix totals/);
    const r = runEngine(['report', 'render', 'q05', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.json.path, 'reports/q05-coordination.md');
    assert.equal(runEngine(['report', 'render', 'q99'], { cwd: dir }).status, 1);
  } finally { cleanup(dir); }
});

test('briefStatus for a completed delivery says so instead of "continue the current phase"', () => {
  const s = delivery();
  s.status = 'completed';
  const b = briefStatus(s, testCtx());
  assert.match(b, /Next: delivery completed/);
  assert.doesNotMatch(b, /continue the current phase/);
});
