// Regression tests for the deferred minor findings from the 0.2.0 final review (fixed in 0.2.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, readdirSync, cpSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { makeRepo, makeDir, cleanup, writeFile, writeJson, runEngine, readDelivery, testCtx, REPO_ROOT, ENGINE_CLI } from '../helpers/fixture.mjs';
import { newDelivery, defaultConfig } from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { classify } from '../../plugins/anvilos-core/engine/lib/classify.mjs';
import { addTask } from '../../plugins/anvilos-core/engine/lib/tasks.mjs';
import { approve } from '../../plugins/anvilos-core/engine/lib/approvals.mjs';
import { evaluateGate } from '../../plugins/anvilos-core/engine/lib/quality.mjs';
import { spawnPortable } from '../../plugins/anvilos-core/engine/lib/spawn.mjs';
import { gitStatus } from '../../plugins/anvilos-core/engine/lib/git.mjs';
import { matchesAny, globsOverlap, CASE_INSENSITIVE_PATHS } from '../../plugins/anvilos-core/engine/lib/paths.mjs';

const lib = (size = 'large') => {
  const classification = { type: 'feature', size, risk: 'medium', greenfield: false, layers: ['api'] };
  return newDelivery({ id: 'd1', title: 'T', request: 'R', classification, ...classify(classification, defaultConfig()), autonomy: 3, budgetLimits: { agentDispatches: 40, retriesPerTask: 3, parallelWriters: 3 } }, testCtx());
};

// ---- M1: concurrent init of one id must not overwrite
test('M1: concurrent delivery init of the same id: exactly one succeeds, the other is refused', async () => {
  const dir = makeDir();
  try {
    const one = (title) => new Promise((resolve) => {
      const c = spawn(process.execPath, [ENGINE_CLI, 'delivery', 'init', 'same', '--type', 'bug-fix', '--size', 'small', '--title', title], { cwd: dir });
      let err = '';
      c.stderr.on('data', d => { err += d; });
      c.on('close', (code) => resolve({ code, err, title }));
    });
    const rs = await Promise.all([one('first'), one('second'), one('third'), one('fourth')]);
    assert.equal(rs.filter(r => r.code === 0).length, 1, JSON.stringify(rs));
    assert.ok(rs.filter(r => r.code !== 0).every(r => /already exists/.test(r.err)), JSON.stringify(rs));
    const winner = rs.find(r => r.code === 0).title;
    assert.equal(readDelivery(dir, 'same').title, winner);
  } finally { cleanup(dir); }
});

// ---- M2: approval checkpoint path persisted, snapshot includes the approval
test('M2: gate approval stores its checkpoint path and the snapshot contains the approval', () => {
  const dir = makeDir();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
    writeJson(dir, 'r.json', { text: 'r', kind: 'functional', priority: 'must', acceptance: ['a'] });
    runEngine(['req', 'add', '--input', 'r.json'], { cwd: dir });
    runEngine(['contract', 'answer', 'q01', '--status', 'answered', '--summary', 'x'], { cwd: dir });
    assert.equal(runEngine(['approve', 'scope', '--statement', 'yes'], { cwd: dir }).status, 0);
    const s = readDelivery(dir, 'd1');
    const apr = s.approvals.at(-1);
    assert.equal(apr.checkpoint, 'checkpoints/001-scope-approved.json');
    const snap = JSON.parse(readFileSync(path.join(dir, '.anvilos/deliveries/d1', apr.checkpoint), 'utf8'));
    assert.equal(snap.state.approvals.at(-1).id, apr.id);
  } finally { cleanup(dir); }
});

// ---- M3: waiver names validated; waivers expire on plan change
test('M3: unknown waiver gate refused; waiver expires when the plan changes', () => {
  const ctx = testCtx();
  const s = lib('large');
  assert.throws(() => approve(s, { waiver: 'bogus', decision: 'approved', statement: 'waive it' }, ctx), /quality gate/);
  approve(s, { waiver: 'docs', decision: 'approved', statement: 'docs later' }, ctx);
  assert.equal(evaluateGate(s, 'docs', ctx).status, 'PASS WITH WARNINGS');
  addTask(s, { title: 'new work', owner: 'dev', kind: 'analysis', acceptance: ['a'], verification: [] }, ctx);
  assert.equal(evaluateGate(s, 'docs', ctx).status, 'BLOCKED', 'waiver granted under an older plan no longer applies');
});

// ---- M4: build and review evidence go stale when covered files change
test('M4: build evidence and code review go stale after the covered files change', () => {
  const dir = makeRepo({ 'src/a.js': 'a', 'package.json': JSON.stringify({ scripts: { build: 'x' } }) });
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'feature', '--size', 'standard'], { cwd: dir });
    runEngine(['project', 'discover'], { cwd: dir });
    writeJson(dir, 't.json', { title: 't', owner: 'dev', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: ['x'] });
    runEngine(['task', 'add', '--input', 't.json'], { cwd: dir });
    runEngine(['evidence', 'run', '--kind', 'build', '--', 'node', '-e', '0'], { cwd: dir });
    runEngine(['evidence', 'record', '--input', '-'], { cwd: dir, input: JSON.stringify({ kind: 'review', gate: 'code-review', summary: 'ok', producedBy: 'rev', relatesTo: ['T-001'], result: 'approved' }) });
    const g = () => runEngine(['quality', 'evaluate', '--json'], { cwd: dir }).json;
    assert.equal(g().build.status, 'PASS');
    assert.equal(g()['code-review'].status, 'PASS');
    writeFile(dir, 'src/a.js', 'changed after review');
    const after = g();
    assert.equal(after.build.status, 'BLOCKED', JSON.stringify(after.build));
    assert.equal(after['code-review'].status, 'BLOCKED', JSON.stringify(after['code-review']));
    assert.match(after['code-review'].reasons.join(' '), /stale/);
  } finally { cleanup(dir); }
});

// ---- M5: release approval goes stale when project files change
test('M5: release approval becomes stale when files change after it; guard reports it', () => {
  const dir = makeRepo({ 'src/app.js': 'FIXED\n' });
  try {
    runEngine(['delivery', 'init', 'rel', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
    writeJson(dir, 'r.json', { text: 'r', kind: 'functional', priority: 'must', acceptance: ['a'] });
    runEngine(['req', 'add', '--input', 'r.json'], { cwd: dir });
    for (const q of ['q01', 'q03', 'q07']) runEngine(['contract', 'answer', q, '--status', 'answered', '--summary', 'x'], { cwd: dir });
    runEngine(['approve', 'scope', '--statement', 'ok'], { cwd: dir });
    writeJson(dir, 't.json', { title: 't', owner: 'dev', kind: 'implementation', ownedPaths: ['src/**'], requirements: ['REQ-001'], acceptance: ['a'], verification: ['node -e 0'] });
    runEngine(['task', 'add', '--input', 't.json'], { cwd: dir });
    runEngine(['task', 'start', 'T-001'], { cwd: dir });
    writeJson(dir, 'res.json', { status: 'complete', filesChanged: ['src/app.js'] });
    runEngine(['task', 'submit', 'T-001', '--result', 'res.json'], { cwd: dir });
    runEngine(['evidence', 'run', '--task', 'T-001', '--', 'node', '-e', '0'], { cwd: dir });
    runEngine(['task', 'complete', 'T-001'], { cwd: dir });
    assert.equal(runEngine(['approve', 'release', '--statement', 'ship'], { cwd: dir }).status, 0);
    const status = () => runEngine(['approvals', '--json'], { cwd: dir }).json.gates.find(g => g.gate === 'release').status;
    assert.equal(status(), 'approved');
    writeFile(dir, 'src/app.js', 'FIXED but edited after release approval\n');
    assert.equal(status(), 'stale');
    const g = runEngine(['guard', 'check', 'vercel --prod', '--json'], { cwd: dir }).json;
    assert.match(g.decision.hookSpecificOutput.permissionDecisionReason, /release gate stale/);
  } finally { cleanup(dir); }
});

// ---- M6: validator contract regex honours \s
test('M6: validator accepts trailing whitespace on contract headings and rejects look-alike headings', () => {
  const tmp = makeDir();
  try {
    for (const d of ['scripts', 'plugins', '.claude-plugin']) cpSync(path.join(REPO_ROOT, d), path.join(tmp, d), { recursive: true });
    const agent = path.join(tmp, 'plugins/anvilos-quality/agents/code-reviewer.md');
    const orig = readFileSync(agent, 'utf8');
    const run = () => spawnSync(process.execPath, [path.join(tmp, 'scripts', 'validate-ecosystem.mjs')], { encoding: 'utf8' });
    writeFileSync(agent, orig.replace(/^## Role$/m, '## Role   '));
    assert.equal(run().status, 0, run().stderr);
    writeFileSync(agent, orig.replace(/^## Role$/m, '## Roles'));
    const r = run();
    assert.equal(r.status, 1);
    assert.match(r.stderr, /missing contract sections: Role/);
  } finally { cleanup(tmp); }
});

// ---- M7: empty arguments survive the cmd.exe path
test('M7: spawnPortable keeps empty-string arguments for .cmd shims', { skip: process.platform !== 'win32' }, () => {
  const dir = makeDir();
  try {
    writeFile(dir, 'echoargs.js', 'console.log(JSON.stringify(process.argv.slice(2)))');
    writeFile(dir, 'echoargs.cmd', `@node "${path.join(dir, 'echoargs.js')}" %*\r\n`);
    const r = spawnPortable(path.join(dir, 'echoargs.cmd'), ['a', '', 'b c'], { encoding: 'utf8' });
    assert.equal(r.status, 0, String(r.stderr));
    assert.deepEqual(JSON.parse(r.stdout.trim()), ['a', '', 'b c']);
  } finally { cleanup(dir); }
});

// ---- M8: non-ASCII paths from git status
test('M8: gitStatus returns exact non-ASCII paths', () => {
  const dir = makeRepo({ 'a.txt': 'a' });
  try {
    writeFile(dir, 'ünïcødé file.txt', 'x');
    writeFile(dir, 'a.txt', 'changed');
    const paths = gitStatus(dir).map(s => s.path).sort();
    assert.deepEqual(paths, ['a.txt', 'ünïcødé file.txt']);
  } finally { cleanup(dir); }
});

// ---- M9: case-insensitive path matching on Windows and macOS
test('M9: path matching ignores case on Windows/macOS and respects it on Linux', () => {
  assert.equal(CASE_INSENSITIVE_PATHS, process.platform === 'win32' || process.platform === 'darwin');
  assert.equal(matchesAny('SRC/App.js', ['src/**']), CASE_INSENSITIVE_PATHS);
  assert.equal(globsOverlap(['Src/api/**'], ['src/API/x.ts']), CASE_INSENSITIVE_PATHS);
  assert.ok(matchesAny('src/App.js', ['src/**']));
});

// ---- M10: atomic write leaves no temp file when writing fails
test('M10: a failed write leaves no .tmp file behind', () => {
  const dir = makeDir();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
    // Make delivery.json a directory so the rename fails deterministically.
    const f = path.join(dir, '.anvilos/deliveries/d1/report-target');
    mkdirSync(path.join(dir, '.anvilos/deliveries/d1/reports/q05-coordination.md'), { recursive: true });
    const r = runEngine(['report', 'render', 'q05', '--force'], { cwd: dir });
    assert.notEqual(r.status, 0);
    const leftovers = readdirSync(path.join(dir, '.anvilos/deliveries/d1/reports')).filter(n => n.endsWith('.tmp'));
    assert.deepEqual(leftovers, []);
    assert.ok(!existsSync(f));
  } finally { cleanup(dir); }
});
