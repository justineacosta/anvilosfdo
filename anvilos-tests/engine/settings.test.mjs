import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDir, cleanup, writeFile } from '../helpers/fixture.mjs';
import {
  LOCKED_GATES, PRESETS, readConfigFile, applyChange, checkGuardrails, diffConfig, fingerprint, serializeConfig, effectiveSettings,
} from '../../plugins/anvilos-core/engine/lib/settings.mjs';
import { validateConfig } from '../../plugins/anvilos-core/engine/lib/schema.mjs';
import { defaultConfig, loadConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';

test('locked gates are scope and release', () => {
  assert.deepEqual([...LOCKED_GATES], ['scope', 'release']);
});

test('presets pass validateConfig and checkGuardrails', () => {
  for (const [name, p] of Object.entries(PRESETS)) {
    assert.deepEqual(validateConfig(applyChange({}, p)), [], name);
    assert.deepEqual(checkGuardrails(p), [], name);
  }
});

test('balanced preset equals the engine defaults for the keys it sets', () => {
  const d = defaultConfig();
  assert.deepEqual(PRESETS.balanced.gates, d.gates);
  assert.equal(PRESETS.balanced.budgets.large.agentDispatches, 120);
  assert.equal(PRESETS.balanced.budgets.retriesPerTask, d.budgets.retriesPerTask);
  assert.equal(PRESETS.balanced.quality.requireAccessibilityReviewForUiChanges, true);
});

test('lean and strict carry the spec values', () => {
  assert.deepEqual(PRESETS.lean.gates.bySize.standard, ['scope', 'release']);
  assert.deepEqual(PRESETS.lean.budgets.small, { agentDispatches: 10, estimatedTokens: 1500000, estimatedCostUsd: 3 });
  assert.deepEqual(PRESETS.lean.budgets.standard, { agentDispatches: 30, estimatedTokens: 6000000, estimatedCostUsd: 12 });
  assert.deepEqual(PRESETS.lean.budgets.large, { agentDispatches: 60, estimatedTokens: 15000000, estimatedCostUsd: 30 });
  assert.equal(PRESETS.lean.budgets.retriesPerTask, 2);
  assert.deepEqual(PRESETS.strict.gates.bySize.small, ['scope', 'implementation', 'release']);
  assert.deepEqual(PRESETS.strict.gates.bySize.standard, ['scope', 'architecture', 'implementation', 'release']);
  assert.equal(PRESETS.strict.budgets.parallelWriters, 1);
  assert.equal(PRESETS.strict.budgets.retriesPerTask, 2);
});

test('balanced and strict clear token and cost caps (so Lean then Strict drops them)', () => {
  for (const name of ['balanced', 'strict']) {
    for (const size of ['small', 'standard', 'large']) {
      assert.equal(PRESETS[name].budgets[size].estimatedTokens, null, `${name}.${size}`);
      assert.equal(PRESETS[name].budgets[size].estimatedCostUsd, null, `${name}.${size}`);
    }
  }
  const afterLean = applyChange({}, PRESETS.lean);
  const afterStrict = applyChange(afterLean, PRESETS.strict);
  assert.equal(afterStrict.budgets.small.estimatedCostUsd, undefined);
  assert.equal(afterStrict.budgets.small.agentDispatches, 15);
});

test('loadConfig accepts a config with a BOM, as config show does', () => {
  const dir = makeDir();
  try {
    writeFile(dir, '.anvilos/config.json', '\uFEFF{ "autonomy": 2 }\r\n');
    assert.equal(loadConfig(dir).autonomy, 2);
  } finally { cleanup(dir); }
});

test('effectiveSettings reports schema errors as invalid and survives wrong types', () => {
  assert.deepEqual(effectiveSettings({ autonomy: 9 }).invalid, ['autonomy: must be an integer 1–4']);
  assert.ok(effectiveSettings({ gates: { bySize: { small: 'scope' } } }).invalid.length > 0);
  assert.ok(effectiveSettings({ gates: 'x' }).invalid.length > 0);
  const arr = effectiveSettings([1]);
  assert.deepEqual(arr.invalid, ['config: must be an object']);
  assert.deepEqual(arr.unknownKeys, []);
});

test('applyChange merges, replaces arrays, deletes on null, keeps unknown keys', () => {
  const raw = { custom: { a: 1 }, legacy: { x: 1 }, gates: { bySize: { small: ['scope', 'release'] } } };
  const out = applyChange(raw, { gates: { bySize: { small: ['scope', 'design', 'release'] } }, autonomy: 2, custom: null });
  assert.deepEqual(out, { legacy: { x: 1 }, gates: { bySize: { small: ['scope', 'design', 'release'] } }, autonomy: 2 });
  assert.deepEqual(raw.custom, { a: 1 }, 'input not mutated');
  assert.deepEqual(raw.gates.bySize.small, ['scope', 'release'], 'input not mutated');
});

test('checkGuardrails refuses empty and missing locked gates', () => {
  const empty = checkGuardrails({ gates: { bySize: { small: [] } } });
  assert.equal(empty.length, 2);
  assert.ok(empty.some(r => r.includes("'scope'")));
  assert.ok(empty.some(r => r.includes("'release'")));
  assert.deepEqual(checkGuardrails({ gates: { bySize: { standard: ['scope', 'implementation'] } } }), ["gates.bySize.standard: must include 'release'"]);
  assert.deepEqual(checkGuardrails({}), []);
  assert.deepEqual(checkGuardrails({ gates: { bySize: { small: null } } }), []);
});

test('diffConfig lists leaf changes sorted', () => {
  const before = { autonomy: 3, budgets: { small: { agentDispatches: 15 } } };
  const after = { autonomy: 2, budgets: { small: { agentDispatches: 15, estimatedCostUsd: 3 } } };
  assert.deepEqual(diffConfig(before, after), [
    { path: 'autonomy', before: 3, after: 2 },
    { path: 'budgets.small.estimatedCostUsd', before: undefined, after: 3 },
  ]);
  assert.deepEqual(diffConfig({ g: ['a', 'b'] }, { g: ['a', 'b'] }), []);
  assert.deepEqual(diffConfig({ g: ['a'] }, { g: ['a', 'b'] }), [{ path: 'g', before: ['a'], after: ['a', 'b'] }]);
  assert.deepEqual(diffConfig({ x: { y: 1 } }, {}), [{ path: 'x.y', before: 1, after: undefined }]);
});

test('fingerprint is stable under key order and changes with the text', () => {
  assert.equal(fingerprint('a', { x: 1, y: { b: 2, a: 1 } }), fingerprint('a', { y: { a: 1, b: 2 }, x: 1 }));
  assert.notEqual(fingerprint('a', { x: 1, y: 2 }), fingerprint('b', { x: 1, y: 2 }));
  assert.match(fingerprint('', {}), /^[0-9a-f]{64}$/);
});

test('serializeConfig writes 2-space JSON with a trailing newline', () => {
  assert.equal(serializeConfig({ a: 1 }), '{\n  "a": 1\n}\n');
});

test('readConfigFile strips a BOM and accepts CRLF', () => {
  const dir = makeDir();
  try {
    assert.deepEqual(readConfigFile(dir), { exists: false, text: '', raw: {} });
    writeFile(dir, '.anvilos/config.json', '﻿{\r\n  "autonomy": 2\r\n}\r\n');
    const r = readConfigFile(dir);
    assert.equal(r.exists, true);
    assert.equal(r.raw.autonomy, 2);
  } finally { cleanup(dir); }
});

test('readConfigFile throws BAD_CONFIG on invalid JSON', () => {
  const dir = makeDir();
  try {
    writeFile(dir, '.anvilos/config.json', '{ nope');
    assert.throws(() => readConfigFile(dir), e => e.code === 'BAD_CONFIG' && e.exitCode === 1 && e.message.includes('config.json'));
  } finally { cleanup(dir); }
});

test('effectiveSettings marks sources, unknown keys and warnings', () => {
  const r = effectiveSettings({ autonomy: 2, legacy: 1, $schema: 'x', gates: { bySize: { small: ['scope'] } } });
  assert.equal(r.settings.autonomy, 2);
  assert.equal(r.sources.autonomy, 'file');
  assert.equal(r.sources.projectId, 'default');
  assert.equal(r.sources['gates.bySize.small'], 'file');
  assert.equal(r.sources['gates.bySize.standard'], 'default');
  assert.deepEqual(r.unknownKeys, ['legacy']);
  assert.deepEqual(r.warnings, ["gates.bySize.small: must include 'release'"]);
});

test('token and cost limits validate', () => {
  assert.equal(validateConfig({ budgets: { small: { estimatedTokens: 0 } } }).length, 1);
  assert.deepEqual(validateConfig({ budgets: { small: { estimatedCostUsd: 3 } } }), []);
});
