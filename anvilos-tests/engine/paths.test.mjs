import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, makeDir, cleanup, writeFile } from '../helpers/fixture.mjs';
import { normalizeGlob, globToRegExp, globsOverlap, matchesAny, listProjectFiles, fingerprint } from '../../plugins/anvilos-core/engine/lib/paths.mjs';

test('globs normalize backslashes', () => {
  assert.equal(normalizeGlob('.\\src\\checkout\\**'), 'src/checkout/**');
  assert.ok(globToRegExp(normalizeGlob('src\\checkout\\**')).test('src/checkout/a/b.js'));
});

test('glob semantics: ** any depth, * one segment, plain path matches file or directory', () => {
  assert.ok(globToRegExp('src/**/*.ts').test('src/a/b/c.ts'));
  assert.ok(globToRegExp('src/**/*.ts').test('src/c.ts'));
  assert.ok(!globToRegExp('src/*.ts').test('src/a/c.ts'));
  assert.ok(matchesAny('src/api/x.ts', ['src/api']));
  assert.ok(!matchesAny('src/apiary/x.ts', ['src/api']));
  assert.ok(matchesAny('README.md', ['README.md']));
});

test('globsOverlap by literal prefix', () => {
  assert.ok(globsOverlap(['src/**'], ['src/api/x.ts']));
  assert.ok(!globsOverlap(['src/api/**'], ['src/ui/**']));
  assert.ok(!globsOverlap(['src/api'], ['src/apiary/**']));
  assert.ok(globsOverlap(['**/*.ts'], ['docs/**']));
  assert.ok(globsOverlap(['src\\a.ts'], ['src/a.ts']));
});

test('listProjectFiles uses git (tracked + untracked, ignores .anvilos) and walks without git', () => {
  const repo = makeRepo({ 'a.js': '1', 'src/b.js': '2', '.gitignore': 'dist/\n' });
  const plain = makeDir();
  try {
    writeFile(repo, 'new.js', 'n');
    writeFile(repo, 'dist/out.js', 'x');
    writeFile(repo, '.anvilos/deliveries/d1/delivery.json', '{}');
    assert.deepEqual(listProjectFiles(repo), ['.gitignore', 'a.js', 'new.js', 'src/b.js']);
    writeFile(plain, 'x/y.txt', 'y');
    writeFile(plain, 'node_modules/m.js', 'm');
    assert.deepEqual(listProjectFiles(plain), ['x/y.txt']);
  } finally { cleanup(repo); cleanup(plain); }
});

test('fingerprint changes only when owned files change', () => {
  const repo = makeRepo({ 'src/a.js': '1', 'docs/r.md': 'r' });
  try {
    const f1 = fingerprint(repo, ['src/**']);
    assert.match(f1, /^[0-9a-f]{64}$/);
    assert.equal(fingerprint(repo, ['src/**']), f1);
    writeFile(repo, 'docs/r.md', 'changed');
    assert.equal(fingerprint(repo, ['src/**']), f1);
    writeFile(repo, 'src/a.js', '2');
    assert.notEqual(fingerprint(repo, ['src/**']), f1);
  } finally { cleanup(repo); }
});
