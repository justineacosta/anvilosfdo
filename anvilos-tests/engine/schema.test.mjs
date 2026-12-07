import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { testCtx, REPO_ROOT } from '../helpers/fixture.mjs';
import { validateDelivery, validateConfig } from '../../plugins/anvilos-core/engine/lib/schema.mjs';
import { newDelivery } from '../../plugins/anvilos-core/engine/lib/store.mjs';

const sample = {
  id: 'd1', title: 'T', request: 'R', projectId: 'p',
  classification: { type: 'feature', size: 'standard', risk: 'medium', greenfield: false, layers: [] },
  path: 'feature-change', phases: ['00-intake'], gates: ['scope', 'implementation', 'release'],
  contractDepth: { required: ['q01'], optional: [] }, autonomy: 3,
  budgetLimits: { agentDispatches: 40, retriesPerTask: 3, parallelWriters: 3 },
};

test('validateDelivery accepts newDelivery output', () => {
  assert.deepEqual(validateDelivery(newDelivery(sample, testCtx())), []);
});

test('validateDelivery reports missing arrays and bad enums', () => {
  const s = newDelivery(sample, testCtx());
  delete s.tasks;
  s.status = 'done';
  const errs = validateDelivery(s).join('\n');
  assert.match(errs, /tasks/);
  assert.match(errs, /status/);
});

test('validateDelivery rejects bad autonomy and bad task status', () => {
  const s = newDelivery(sample, testCtx());
  s.autonomy = 7;
  s.tasks.push({ id: 'T-001', status: 'weird' });
  const errs = validateDelivery(s).join('\n');
  assert.match(errs, /autonomy/);
  assert.match(errs, /tasks\[0\]\.status/);
});

test('validateConfig accepts empty and the v0.1.0 example', () => {
  assert.deepEqual(validateConfig({}), []);
  const example = JSON.parse(readFileSync(path.join(REPO_ROOT, 'config', 'anvilos.example.json'), 'utf8'));
  assert.deepEqual(validateConfig(example), []);
});

test('validateConfig rejects autonomy 5 with roadmap message', () => {
  assert.match(validateConfig({ autonomy: 5 }).join(), /Level 5 is not implemented \(roadmap P4\)/);
});

test('validateConfig rejects unknown gates and invalid regex patterns', () => {
  const errs = validateConfig({ gates: { bySize: { small: ['scope', 'bogus'] } }, sensitiveOperations: { extraPatterns: ['(unclosed'] } }).join('\n');
  assert.match(errs, /bogus/);
  assert.match(errs, /extraPatterns/);
});

test('published JSON schemas exist and parse', () => {
  for (const f of ['delivery.schema.json', 'anvilos-config.schema.json']) {
    const s = JSON.parse(readFileSync(path.join(REPO_ROOT, 'schemas', f), 'utf8'));
    assert.equal(s.$schema, 'https://json-schema.org/draft/2020-12/schema');
  }
});
