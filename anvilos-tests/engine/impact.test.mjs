import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { makeRepo, cleanup, writeJson, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { impact } from '../../plugins/anvilos-core/engine/lib/impact.mjs';

const repo = () => makeRepo({
  'src/price.js': 'export function price(x) { return x; }\n',
  'src/cart.js': "import { price } from './price.js';\nexport const total = (xs) => xs.map(price);\n",
  'tests/price.test.js': "import { price } from '../src/price.js';\n",
  'docs/notes.md': 'unrelated\n',
});

test('impact finds importers and tests of a changed module and owning tasks', () => {
  const dir = repo();
  try {
    const state = { tasks: [{ id: 'T-001', status: 'pending', ownedPaths: ['src/cart.js'], requirements: ['REQ-001'] }, { id: 'T-002', status: 'pending', ownedPaths: ['docs/**'], requirements: [] }] };
    const r = impact(dir, state, ['src/price.js']);
    assert.deepEqual(r.files, ['src/price.js']);
    const refFiles = [...new Set(r.references.map(x => x.file))].sort();
    assert.deepEqual(refFiles, ['src/cart.js', 'src/price.js', 'tests/price.test.js']);
    assert.deepEqual(r.tests, ['tests/price.test.js']);
    assert.deepEqual(r.owningTasks, ['T-001']);
    assert.deepEqual(r.requirements, ['REQ-001']);
    assert.equal(r.truncated, false);
  } finally { cleanup(dir); }
});

test('impact accepts symbols and globs', () => {
  const dir = repo();
  try {
    const r = impact(dir, null, ['total']);
    assert.deepEqual(r.references.map(x => x.file), ['src/cart.js']);
    const g = impact(dir, null, ['src/**']);
    assert.deepEqual(g.files, ['src/cart.js', 'src/price.js']);
  } finally { cleanup(dir); }
});

test('impact caps references at 200', () => {
  const lines = Array.from({ length: 250 }, (_, i) => `useWidget(${i});`).join('\n');
  const dir = makeRepo({ 'a.js': lines });
  try {
    const r = impact(dir, null, ['useWidget']);
    assert.equal(r.references.length, 200);
    assert.equal(r.truncated, true);
  } finally { cleanup(dir); }
});

test('cli: impact --write updates q03 generated block and records evidence', () => {
  const dir = repo();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'feature', '--size', 'standard'], { cwd: dir });
    const r = runEngine(['impact', 'src/price.js', '--write', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    const md = readFileSync(path.join(dir, '.anvilos/deliveries/d1/reports/q03-impact.md'), 'utf8');
    assert.match(md, /anvilos:generated:start/);
    assert.match(md, /tests\/price\.test\.js/);
    const s = readDelivery(dir, 'd1');
    assert.equal(s.evidence.at(-1).producedBy, 'impact-engine');
    assert.equal(s.evidence.at(-1).path, 'reports/q03-impact.md');
  } finally { cleanup(dir); }
});
