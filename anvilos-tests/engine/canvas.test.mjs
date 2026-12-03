import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { testCtx, makeDir, cleanup, runEngine } from '../helpers/fixture.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { addTask } from '../../plugins/anvilos-core/engine/lib/tasks.mjs';
import { addRequirement } from '../../plugins/anvilos-core/engine/lib/requirements.mjs';
import { addRisk } from '../../plugins/anvilos-core/engine/lib/risks.mjs';
import { renderCanvas } from '../../plugins/anvilos-core/engine/lib/canvas.mjs';

function delivery() {
  const ctx = testCtx();
  const classification = { type: 'feature', size: 'large', risk: 'high', greenfield: false, layers: ['frontend'] };
  const s = newDelivery({ id: 'd1', title: 'Board <b>test</b>', request: 'R', classification, ...classify(classification, defaultConfig()), autonomy: 3, budgetLimits: { agentDispatches: 40, retriesPerTask: 3, parallelWriters: 3 } }, ctx);
  addRequirement(s, { text: 'Requirement "quoted" & more', kind: 'functional', priority: 'must', acceptance: ['a'] }, ctx);
  addTask(s, { title: '<script>alert(1)</script>', owner: 'dev', kind: 'implementation', ownedPaths: ['src/**'], requirements: ['REQ-001'], acceptance: ['a'], verification: ['npm test'] }, ctx);
  addTask(s, { title: 'Second', owner: 'qa', kind: 'review', dependsOn: ['T-001'], acceptance: ['a'], verification: [] }, ctx);
  addRisk(s, { title: 'Risky', probability: 4, impact: 4, mitigation: 'm' }, ctx);
  return s;
}

test('canvas escapes hostile titles and contains no script or external URLs', () => {
  const html = renderCanvas(delivery(), testCtx());
  assert.ok(!/<script/i.test(html));
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /Board &lt;b&gt;test&lt;\/b&gt;/);
  assert.ok(!/(src|href)=["']https?:/i.test(html));
  assert.match(html, /<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">/);
  assert.match(html, /prefers-color-scheme: dark/);
});

test('canvas contains every task id, gate and contract question', () => {
  const s = delivery();
  const html = renderCanvas(s, testCtx());
  for (const t of s.tasks) assert.ok(html.includes(t.id), t.id);
  for (const g of s.gates) assert.ok(html.includes(g), g);
  for (let i = 1; i <= 10; i++) assert.ok(html.includes(`Q${String(i).padStart(2, '0')}`), `Q${i}`);
  assert.ok(html.includes('RISK-001'));
  assert.ok(html.includes('REQ-001'));
});

test('cli: canvas render writes canvas.html and returns its path', () => {
  const dir = makeDir();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
    const r = runEngine(['canvas', 'render', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.json.path, '.anvilos/deliveries/d1/canvas.html');
    assert.ok(existsSync(path.join(dir, r.json.path)));
    assert.match(readFileSync(path.join(dir, r.json.path), 'utf8'), /<!DOCTYPE html>/);
  } finally { cleanup(dir); }
});
