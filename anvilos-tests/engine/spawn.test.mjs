import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { spawnPortable } from '../../plugins/anvilos-core/engine/lib/spawn.mjs';
import { REPO_ROOT, makeDir, cleanup } from '../helpers/fixture.mjs';

test('spawnPortable runs npm (a .cmd shim on Windows) without a shell', () => {
  const r = spawnPortable('npm', ['--version'], { encoding: 'utf8', timeout: 60000 });
  assert.equal(r.status, 0, String(r.error || r.stderr));
  assert.match(r.stdout, /^\d+\.\d+\.\d+/);
});

test('spawnPortable refuses cmd metacharacters when a shell shim is involved', { skip: process.platform !== 'win32' }, () => {
  assert.throws(() => spawnPortable('npm', ['run', 'a&b'], { encoding: 'utf8' }), /cmd\.exe would interpret/);
});

test('spawnPortable reports a missing executable as an error result, not a throw', () => {
  const r = spawnPortable('definitely-not-a-real-binary-xyz', [], { encoding: 'utf8' });
  assert.ok(r.error || r.status !== 0);
});

test('root CLI finds the claude CLI through the portable spawner (no false "not found")', () => {
  const dir = makeDir();
  try {
    const probe = spawnPortable('claude', ['--version'], { encoding: 'utf8', timeout: 60000 });
    const r = spawnSync(process.execPath, [path.join(REPO_ROOT, 'scripts', 'anvilos.mjs'), 'validate', '--native'], { cwd: dir, encoding: 'utf8', timeout: 600000 });
    if (probe.status === 0) assert.doesNotMatch(r.stderr, /Claude CLI is not available/);
    else assert.match(r.stderr, /Claude CLI is not available/);
  } finally { cleanup(dir); }
});
