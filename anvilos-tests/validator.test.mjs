import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { REPO_ROOT } from './helpers/fixture.mjs';

test('structural validator runs and passes on this repository', () => {
  const r = spawnSync(process.execPath, [path.join(REPO_ROOT, 'scripts', 'validate-ecosystem.mjs')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  assert.match(r.stdout, /Anvilos structural validation: PASS/);
});
