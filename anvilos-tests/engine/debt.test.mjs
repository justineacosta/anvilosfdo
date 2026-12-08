import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { makeRepo, makeDir, cleanup, writeFile, runEngine, REPO_ROOT } from '../helpers/fixture.mjs';
import { scanDebt } from '../../plugins/anvilos-core/engine/lib/debt.mjs';

test('scanDebt finds markers, reads upgrade triggers, skips secrets/vendor/binary files', () => {
  const dir = makeRepo({
    'src/a.js': '// shortcut: hard-coded tax rate | upgrade when: second country launches\nconst x = 1;\n',
    'src/b.js': '// anvilos-debt: no retry on webhook\n',
    'node_modules/m/index.js': '// shortcut: vendor code\n',
    '.env': 'NOTE=shortcut: secret file\n',
    'img.png': Buffer.from([0, 1, 2, 3]),
  });
  try {
    const r = scanDebt(dir);
    assert.equal(r.count, 2);
    const a = r.findings.find(f => f.file === 'src/a.js');
    assert.equal(a.line, 1);
    assert.equal(a.description, 'hard-coded tax rate');
    assert.equal(a.upgradeTrigger, 'second country launches');
    assert.equal(r.findings.find(f => f.file === 'src/b.js').hasUpgradeTrigger, false);
    assert.equal(r.missingUpgradeTrigger, 1);
  } finally { cleanup(dir); }
});

test('scanDebt works outside git', () => {
  const dir = makeDir();
  try {
    writeFile(dir, 'x.py', '# shortcut: temp | upgrade when: v2\n');
    assert.equal(scanDebt(dir).count, 1);
  } finally { cleanup(dir); }
});

test('cli: engine debt prints the report and --out stays inside the project', () => {
  const dir = makeRepo({ 'a.js': '// shortcut: x | upgrade when: y\n' });
  try {
    const r = runEngine(['debt', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.json.count, 1);
    assert.equal(runEngine(['debt', '--out', 'docs/debt.json'], { cwd: dir }).status, 0);
    assert.equal(JSON.parse(readFileSync(path.join(dir, 'docs/debt.json'), 'utf8')).count, 1);
    assert.equal(runEngine(['debt', '--out', '../outside.json'], { cwd: dir }).status, 1);
    assert.equal(existsSync(path.join(dir, '..', 'outside.json')), false);
  } finally { cleanup(dir); }
});

test('repo-root debt-ledger script delegates to the engine and keeps its exit semantics', () => {
  const dir = makeRepo({ 'a.js': '// anvilos-debt: missing trigger\n' });
  try {
    const r = spawnSync(process.execPath, [path.join(REPO_ROOT, 'scripts', 'debt-ledger.mjs')], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 1, 'exit 1 when a marker lacks an upgrade trigger');
    assert.equal(JSON.parse(r.stdout).count, 1);
  } finally { cleanup(dir); }
});

test('the debt command uses the plugin engine, not a repo-root script', () => {
  const md = readFileSync(path.join(REPO_ROOT, 'plugins/anvilos-core/commands/debt.md'), 'utf8');
  assert.match(md, /node "\$\{CLAUDE_PLUGIN_ROOT\}\/engine\/cli\.mjs" debt/);
  assert.doesNotMatch(md, /node scripts\//);
});
