// Scenario 02 — Existing feature development: project intelligence, change impact, traceability, implementation, regression testing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, engine, req, task, result, verifyArgv, writeFile, CHECK } from './_harness.mjs';

test('scenario 02: impact finds importers and tests; requirement traces to files; completion needs passing regression evidence', () => {
  const dir = makeRepo({
    'package.json': JSON.stringify({ name: 'shop', scripts: { test: 'node --test' } }),
    'src/price.js': 'export const price = (x) => x;\n',
    'src/cart.js': "import { price } from './price.js';\nexport const total = (xs) => xs.map(price);\n",
    'tests/price.test.js': "import { price } from '../src/price.js';\n",
  });
  const E = engine(dir);
  try {
    E.ok(['delivery', 'init', 'discounts', '--type', 'feature', '--size', 'small', '--layers', 'backend']);
    assert.equal(E.json(['project', 'discover']).scripts.test, 'node --test');
    const imp = E.json(['impact', 'src/price.js', '--write']);
    assert.deepEqual(imp.tests, ['tests/price.test.js']);
    assert.ok(imp.references.some(r => r.file === 'src/cart.js'));
    assert.match(E.report('reports/q03-impact.md', 'discounts'), /tests\/price\.test\.js/);
    E.ok(['req', 'add'], req('Prices apply percentage discounts'));
    E.ok(['contract', 'answer', 'q01', '--status', 'answered', '--summary', 'Percentage discounts on prices']);
    E.ok(['approve', 'scope', '--statement', 'Yes, discounts only']);
    const script = CHECK('src/price.js', 'discount');
    E.ok(['task', 'add'], task({ ownedPaths: ['src/price.js'], requirements: ['REQ-001'], verification: [`node -e ${script}`] }));
    E.ok(['task', 'start', 'T-001']);
    writeFile(dir, 'src/price.js', 'export const price = (x, discount = 0) => x * (1 - discount);\n');
    E.ok(['task', 'submit', 'T-001', '--result', '-'], result(['src/price.js']));
    assert.equal(E.code(['task', 'complete', 'T-001']), 2, 'no evidence yet');
    assert.equal(E.json(['evidence', 'run', '--task', 'T-001', '--kind', 'test', ...verifyArgv(script)]).result, 'executed-passed');
    E.ok(['task', 'complete', 'T-001']);
    const [t] = E.json(['req', 'trace', 'REQ-001']);
    assert.deepEqual(t.files, ['src/price.js']);
    assert.deepEqual(t.tasks, ['T-001']);
    assert.ok(t.evidence.length >= 1);
  } finally { E.done(); cleanup(dir); }
});
