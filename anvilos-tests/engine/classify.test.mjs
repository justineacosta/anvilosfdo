import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDir, cleanup, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';

const cfg = defaultConfig();

test('greenfield saas large → greenfield-product path, all 12 phases, 5 gates', () => {
  const c = classify({ type: 'saas', size: 'large', risk: 'medium', greenfield: true, layers: ['frontend', 'backend', 'db'] }, cfg);
  assert.equal(c.path, 'greenfield-product');
  assert.equal(c.phases.length, 12);
  assert.deepEqual(c.gates, ['scope', 'architecture', 'design', 'implementation', 'release']);
  assert.equal(c.contractDepth.required.length, 10);
});

test('small bug-fix → 2 gates and 4 required questions', () => {
  const c = classify({ type: 'bug-fix', size: 'small', risk: 'low', greenfield: false, layers: ['backend'] }, cfg);
  assert.equal(c.path, 'bug-fix');
  assert.deepEqual(c.phases, ['00-intake', '01-discovery', '06-implementation', '07-qa', '10-handoff']);
  assert.deepEqual(c.gates, ['scope', 'release']);
  assert.deepEqual(c.contractDepth.required, ['q01', 'q03', 'q07', 'q08']);
  assert.equal(c.playbook, 'docs/anvilos/workflows/bug-fix.md');
});

test('db layer forces q09 even when small', () => {
  const c = classify({ type: 'bug-fix', size: 'small', risk: 'low', greenfield: false, layers: ['db'] }, cfg);
  assert.ok(c.contractDepth.required.includes('q09'));
  assert.ok(!c.contractDepth.optional.includes('q09'));
});

test('product types map to feature-change when brownfield', () => {
  assert.equal(classify({ type: 'ecommerce', size: 'standard', risk: 'medium', greenfield: false, layers: [] }, cfg).path, 'feature-change');
  assert.equal(classify({ type: 'feature', size: 'standard', risk: 'medium', greenfield: true, layers: [] }, cfg).path, 'feature-delivery');
  assert.equal(classify({ type: 'api', size: 'standard', risk: 'medium', greenfield: false, layers: [] }, cfg).path, 'api-development');
  assert.equal(classify({ type: 'infrastructure', size: 'standard', risk: 'medium', greenfield: false, layers: [] }, cfg).path, 'maintenance');
});

test('config bySize override is honored', () => {
  const c2 = { ...cfg, gates: { bySize: { ...cfg.gates.bySize, small: ['release'] } } };
  assert.deepEqual(classify({ type: 'bug-fix', size: 'small', risk: 'low', greenfield: false, layers: [] }, c2).gates, ['release']);
});

test('unknown type throws BAD_CLASSIFICATION', () => {
  assert.throws(() => classify({ type: 'teleporter', size: 'small', risk: 'low', greenfield: false, layers: [] }, cfg), { code: 'BAD_CLASSIFICATION' });
  assert.throws(() => classify({ type: 'bug-fix', size: 'huge', risk: 'low', greenfield: false, layers: [] }, cfg), { code: 'BAD_CLASSIFICATION' });
});

test('cli: delivery classify previews without writing; init stores classification, path, phases, gates and contractDepth', () => {
  const dir = makeDir();
  try {
    const p = runEngine(['delivery', 'classify', '--type', 'saas', '--size', 'large', '--greenfield', '--layers', 'frontend,db', '--json'], { cwd: dir });
    assert.equal(p.status, 0, p.stderr);
    assert.equal(p.json.path, 'greenfield-product');
    assert.equal(runEngine(['delivery', 'list', '--json'], { cwd: dir }).json.length, 0);
    const r = runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small', '--risk', 'low'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    const s = readDelivery(dir, 'd1');
    assert.equal(s.path, 'bug-fix');
    assert.equal(s.phases.length, 5);
    assert.deepEqual(s.gates, ['scope', 'release']);
    assert.deepEqual(s.contractDepth.required, ['q01', 'q03', 'q07', 'q08']);
    assert.equal(s.budget.limits.agentDispatches, 15);
  } finally { cleanup(dir); }
});
