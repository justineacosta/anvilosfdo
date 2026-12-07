import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { makeRepo, makeDir, cleanup, writeFile, commitAll, runEngine } from '../helpers/fixture.mjs';
import { discoverProject, readKnowledge } from '../../plugins/anvilos-core/engine/lib/project.mjs';

test('discoverProject detects node scripts, CI, tests and lists .env as present without reading it', () => {
  const dir = makeRepo({
    'package.json': JSON.stringify({ name: 'x', scripts: { test: 'node --test', build: 'tsc -b', 'type-check': 'tsc --noEmit' } }),
    'package-lock.json': '{}',
    '.github/workflows/ci.yml': 'on: push',
    'tests/a.test.js': '',
    '.env': 'SECRET=1',
    '.env.example': 'SECRET=',
  });
  try {
    const k = discoverProject(dir);
    assert.equal(k.scripts.test, 'node --test');
    assert.equal(k.scripts.build, 'tsc -b');
    assert.equal(k.scripts.typecheck, 'tsc --noEmit');
    assert.equal(k.packageManager, 'npm');
    assert.ok(k.technologies.includes('Node.js'));
    assert.deepEqual(k.ci, ['.github/workflows/ci.yml']);
    assert.deepEqual(k.testDirs, ['tests']);
    assert.deepEqual(k.secretFilesPresent, ['.env']);
    assert.ok(!JSON.stringify(k).includes('SECRET=1'));
    assert.match(k.gitHead, /^[0-9a-f]{40}$/);
    assert.equal(k.stale, false);
    const written = JSON.parse(readFileSync(path.join(dir, '.anvilos', 'project.json'), 'utf8'));
    assert.equal(written.scripts.test, 'node --test');
  } finally { cleanup(dir); }
});

test('knowledge marked stale after new commit', () => {
  const dir = makeRepo({ 'a.txt': 'a' });
  try {
    discoverProject(dir);
    assert.equal(readKnowledge(dir).stale, false);
    writeFile(dir, 'b.txt', 'b');
    commitAll(dir, 'more');
    assert.equal(readKnowledge(dir).stale, true);
  } finally { cleanup(dir); }
});

test('works outside git and detects workspaces', () => {
  const dir = makeDir();
  try {
    writeFile(dir, 'package.json', JSON.stringify({ workspaces: ['packages/*'] }));
    writeFile(dir, 'pnpm-lock.yaml', '');
    const k = discoverProject(dir);
    assert.equal(k.gitHead, null);
    assert.equal(k.packageManager, 'pnpm');
    assert.deepEqual(k.workspaces, ['packages/*']);
  } finally { cleanup(dir); }
});

test('readKnowledge returns null before discovery', () => {
  const dir = makeDir();
  try { assert.equal(readKnowledge(dir), null); } finally { cleanup(dir); }
});

test('cli: project discover and show', () => {
  const dir = makeRepo({ 'package.json': JSON.stringify({ scripts: { test: 'x' } }) });
  try {
    const r = runEngine(['project', 'discover', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.json.scripts.test, 'x');
    assert.ok(existsSync(path.join(dir, '.anvilos', 'project.json')));
    const s = runEngine(['project', 'show', '--json'], { cwd: dir });
    assert.equal(s.json.scripts.test, 'x');
  } finally { cleanup(dir); }
});
