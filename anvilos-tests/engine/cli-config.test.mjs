import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { makeDir, makeRepo, cleanup, writeFile, writeJson, runEngine } from '../helpers/fixture.mjs';

const CFG = (dir) => path.join(dir, '.anvilos', 'config.json');

function preview(dir, args, input) {
  return runEngine(['config', 'preview', ...args, '--json'], { cwd: dir, input });
}

test('config show with no file reports defaults', () => {
  const dir = makeDir();
  try {
    const r = runEngine(['config', 'show', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.json.exists, false);
    assert.equal(r.json.settings.autonomy, 3);
    assert.equal(r.json.sources.autonomy, 'default');
    assert.deepEqual(r.json.unknownKeys, []);
  } finally { cleanup(dir); }
});

test('config show reports unknown keys and guardrail warnings', () => {
  const dir = makeDir();
  try {
    writeJson(dir, '.anvilos/config.json', { legacy: 1, gates: { bySize: { small: ['scope'] } } });
    const r = runEngine(['config', 'show', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.json.unknownKeys, ['legacy']);
    assert.equal(r.json.warnings.length, 1);
  } finally { cleanup(dir); }
});

test('config show on invalid JSON exits 1 naming the file', () => {
  const dir = makeDir();
  try {
    writeFile(dir, '.anvilos/config.json', '{ broken');
    const r = runEngine(['config', 'show', '--json'], { cwd: dir });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /config\.json/);
  } finally { cleanup(dir); }
});

test('config show reports schema errors and never crashes on wrong types', () => {
  const dir = makeDir();
  try {
    writeJson(dir, '.anvilos/config.json', { autonomy: 9 });
    const j = runEngine(['config', 'show', '--json'], { cwd: dir });
    assert.equal(j.status, 0, j.stderr);
    assert.deepEqual(j.json.invalid, ['autonomy: must be an integer 1–4']);
    const h = runEngine(['config', 'show'], { cwd: dir });
    assert.match(h.stdout, /Invalid: autonomy/);
    for (const cfg of [{ gates: { bySize: { small: 'scope' } } }, { gates: 'x' }, { budgets: 'x' }, [1]]) {
      writeJson(dir, '.anvilos/config.json', cfg);
      const r = runEngine(['config', 'show'], { cwd: dir });
      assert.equal(r.status, 0, `${JSON.stringify(cfg)}: ${r.stderr}`);
      assert.match(r.stdout, /Invalid:/);
    }
  } finally { cleanup(dir); }
});

test('preview of Strict after Lean removes the token and cost caps', () => {
  const dir = makeDir();
  try {
    const p1 = preview(dir, ['--preset', 'lean']);
    runEngine(['config', 'apply', '--preset', 'lean', '--expect', p1.json.fingerprint, '--json'], { cwd: dir });
    const p2 = preview(dir, ['--preset', 'strict']);
    assert.equal(p2.status, 0, p2.stderr);
    assert.ok(p2.json.changes.some(c => c.path === 'budgets.small.estimatedCostUsd' && c.before === 3 && c.after === undefined));
    const a = runEngine(['config', 'apply', '--preset', 'strict', '--expect', p2.json.fingerprint, '--json'], { cwd: dir });
    assert.equal(a.status, 0, a.stderr);
    assert.equal(JSON.parse(readFileSync(CFG(dir), 'utf8')).budgets.small.estimatedCostUsd, undefined);
  } finally { cleanup(dir); }
});

test('config presets lists balanced, lean and strict', () => {
  const dir = makeDir();
  try {
    const r = runEngine(['config', 'presets', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(Object.keys(r.json.presets).sort(), ['balanced', 'lean', 'strict']);
  } finally { cleanup(dir); }
});

test('config preview writes nothing and returns a fingerprint', () => {
  const dir = makeDir();
  try {
    const r = preview(dir, ['--preset', 'lean']);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.json.ok, true);
    assert.match(r.json.fingerprint, /^[0-9a-f]{64}$/);
    assert.ok(r.json.changes.some(c => c.path === 'budgets.small.estimatedCostUsd' && c.after === 3));
    assert.equal(existsSync(CFG(dir)), false);
  } finally { cleanup(dir); }
});

test('config apply with the preview fingerprint writes 2-space JSON and keeps unknown keys', () => {
  const dir = makeDir();
  try {
    writeJson(dir, '.anvilos/config.json', { legacy: { x: 1 } });
    const p = preview(dir, ['--preset', 'lean']);
    const a = runEngine(['config', 'apply', '--preset', 'lean', '--expect', p.json.fingerprint, '--json'], { cwd: dir });
    assert.equal(a.status, 0, a.stderr);
    assert.equal(a.json.ok, true);
    assert.equal(a.json.written, '.anvilos/config.json');
    const text = readFileSync(CFG(dir), 'utf8');
    assert.ok(text.endsWith('}\n'));
    assert.ok(text.includes('\n  "legacy": {'), 'two-space indentation');
    const cfg = JSON.parse(text);
    assert.deepEqual(cfg.legacy, { x: 1 });
    assert.equal(cfg.budgets.standard.estimatedTokens, 6000000);
  } finally { cleanup(dir); }
});

test('config apply takes --input from stdin', () => {
  const dir = makeDir();
  try {
    const p = preview(dir, ['--input', '-'], '{"autonomy":2}');
    assert.equal(p.status, 0, p.stderr);
    const a = runEngine(['config', 'apply', '--input', '-', '--expect', p.json.fingerprint, '--json'], { cwd: dir, input: '{"autonomy":2}' });
    assert.equal(a.status, 0, a.stderr);
    assert.equal(JSON.parse(readFileSync(CFG(dir), 'utf8')).autonomy, 2);
  } finally { cleanup(dir); }
});

test('config apply refuses a stale fingerprint', () => {
  const dir = makeDir();
  try {
    writeJson(dir, '.anvilos/config.json', { autonomy: 3 });
    const p = preview(dir, ['--preset', 'strict']);
    writeFileSync(CFG(dir), '{ "autonomy": 2 }\n');
    const a = runEngine(['config', 'apply', '--preset', 'strict', '--expect', p.json.fingerprint, '--json'], { cwd: dir });
    assert.equal(a.status, 2);
    assert.equal(a.json.ok, false);
    assert.equal(a.json.code, 'STALE');
    assert.equal(readFileSync(CFG(dir), 'utf8'), '{ "autonomy": 2 }\n');
  } finally { cleanup(dir); }
});

test('config apply with no changes writes nothing', () => {
  const dir = makeDir();
  try {
    const p = preview(dir, ['--input', '-'], '{}');
    const a = runEngine(['config', 'apply', '--input', '-', '--expect', p.json.fingerprint, '--json'], { cwd: dir, input: '{}' });
    assert.equal(a.status, 0, a.stderr);
    assert.deepEqual(a.json, { ok: true, written: null, changes: [] });
    assert.equal(existsSync(CFG(dir)), false);
  } finally { cleanup(dir); }
});

test('config preview refuses removing a locked gate', () => {
  const dir = makeDir();
  try {
    const r = preview(dir, ['--input', '-'], '{"gates":{"bySize":{"small":["design"]}}}');
    assert.equal(r.status, 2);
    assert.equal(r.json.ok, false);
    assert.equal(r.json.code, 'GUARDRAIL');
    assert.equal(r.json.reasons.length, 2);
  } finally { cleanup(dir); }
});

test('an old config dropping release blocks unrelated saves', () => {
  const dir = makeDir();
  try {
    writeJson(dir, '.anvilos/config.json', { gates: { bySize: { small: ['scope'] } } });
    const r = preview(dir, ['--input', '-'], '{"autonomy":2}');
    assert.equal(r.status, 2);
    assert.equal(r.json.code, 'GUARDRAIL');
  } finally { cleanup(dir); }
});

test('config preview refuses autonomy 5 as INVALID', () => {
  const dir = makeDir();
  try {
    const r = preview(dir, ['--input', '-'], '{"autonomy":5}');
    assert.equal(r.status, 2);
    assert.equal(r.json.code, 'INVALID');
  } finally { cleanup(dir); }
});

test('config apply refuses an invalid JSON config without writing', () => {
  const dir = makeDir();
  try {
    writeFile(dir, '.anvilos/config.json', '{ broken');
    const a = runEngine(['config', 'apply', '--preset', 'lean', '--expect', 'x', '--json'], { cwd: dir });
    assert.equal(a.status, 1);
    assert.equal(readFileSync(CFG(dir), 'utf8'), '{ broken');
  } finally { cleanup(dir); }
});

test('config usage errors: both or neither of --input/--preset, unknown preset, missing --expect', () => {
  const dir = makeDir();
  try {
    assert.equal(runEngine(['config', 'preview', '--json'], { cwd: dir }).status, 1);
    assert.equal(runEngine(['config', 'preview', '--preset', 'lean', '--input', '-', '--json'], { cwd: dir, input: '{}' }).status, 1);
    const u = runEngine(['config', 'preview', '--preset', 'nope'], { cwd: dir });
    assert.equal(u.status, 1);
    assert.match(u.stderr, /balanced, lean, strict/);
    assert.equal(runEngine(['config', 'apply', '--preset', 'lean'], { cwd: dir }).status, 1);
    assert.equal(runEngine(['config', 'bogus'], { cwd: dir }).status, 1);
  } finally { cleanup(dir); }
});

test('config preview human output lists path: before → after', () => {
  const dir = makeDir();
  try {
    const r = runEngine(['config', 'preview', '--input', '-'], { cwd: dir, input: '{"autonomy":2}' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /autonomy: 3 → 2/);
  } finally { cleanup(dir); }
});

test('status shows configWarnings for a config dropping release', () => {
  const dir = makeRepo({ 'a.txt': 'x\n' });
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
    writeJson(dir, '.anvilos/config.json', { gates: { bySize: { small: ['scope'] } } });
    const r = runEngine(['status', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.json.configWarnings, ["gates.bySize.small: must include 'release'"]);
    const brief = runEngine(['status', '--brief'], { cwd: dir });
    assert.match(brief.stdout, /Config: 1 warning/);
  } finally { cleanup(dir); }
});
