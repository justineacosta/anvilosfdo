import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { makeDir, cleanup, writeJson, runEngine, readDelivery, REPO_ROOT } from '../helpers/fixture.mjs';
import { COMMANDS, parseArgs } from '../../plugins/anvilos-core/engine/cli.mjs';

const EXPECTED_GROUPS = ['delivery', 'project', 'contract', 'registry', 'task', 'budget', 'req', 'cr', 'approve', 'reject', 'approvals', 'accept', 'evidence', 'artifact', 'risk', 'quality', 'recover', 'checkpoint', 'impact', 'status', 'report', 'canvas'];

test('parseArgs handles values, booleans, = form and -- passthrough', () => {
  const a = parseArgs(['task', 'start', 'T-1', '--isolation', 'worktree', '--json', '--title=x y', '--', 'npm', '--version']);
  assert.deepEqual(a._, ['task', 'start', 'T-1']);
  assert.equal(a.flags.isolation, 'worktree');
  assert.equal(a.flags.json, true);
  assert.equal(a.flags['title'], 'x y');
  assert.deepEqual(a.flags['--'], ['npm', '--version']);
});

test('help lists all groups', () => {
  for (const g of EXPECTED_GROUPS) assert.ok(Object.keys(COMMANDS).includes(g), `COMMANDS has ${g}`);
  const r = runEngine(['--help'], { cwd: makeDir() });
  assert.equal(r.status, 0);
  for (const g of Object.keys(COMMANDS)) assert.match(r.stdout, new RegExp(`^  ${g}\\b`, 'm'), g);
  assert.match(runEngine(['--version'], { cwd: makeDir() }).stdout, /^\d+\.\d+\.\d+/);
});

test('references/cli.md mentions every group in --help', () => {
  const doc = readFileSync(path.join(REPO_ROOT, 'plugins/anvilos-core/skills/delivery-orchestrator/references/cli.md'), 'utf8');
  for (const g of Object.keys(COMMANDS)) assert.match(doc, new RegExp(`\`${g}[ \`]`), `cli.md documents ${g}`);
  assert.match(doc, /Exit codes/);
  assert.match(doc, /--input/);
});

test('root passthrough returns engine exit code', () => {
  const dir = makeDir();
  try {
    const cli = path.join(REPO_ROOT, 'scripts', 'anvilos.mjs');
    const ok = spawnSync(process.execPath, [cli, 'delivery', 'delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir, encoding: 'utf8' });
    assert.equal(ok.status, 0, ok.stderr);
    const again = spawnSync(process.execPath, [cli, 'delivery', 'delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir, encoding: 'utf8' });
    assert.equal(again.status, 2);
    const st = spawnSync(process.execPath, [cli, 'status'], { cwd: dir, encoding: 'utf8' });
    assert.match(st.stdout, /d1/);
  } finally { cleanup(dir); }
});

test('v1 workflow import preserves original file and copies decisions', () => {
  const dir = makeDir();
  try {
    const v1 = { schemaVersion: 1, workflowId: 'Cartly-Checkout', title: 'Cartly checkout', status: 'in_progress', createdAt: 'x', updatedAt: 'x', currentPhase: 'design',
      phases: [{ id: 'discovery', status: 'completed', approvalRequired: false, approvedBy: null, evidence: ['notes.md'] }, { id: 'design', status: 'completed', approvalRequired: true, approvedBy: 'user-confirmed', evidence: [] }, { id: 'custom-step', status: 'pending', approvalRequired: false, approvedBy: null, evidence: [] }],
      decisions: ['Use Stripe'], assumptions: ['EU only'], blockers: ['API key pending'], artifacts: [], history: [] };
    const file = writeJson(dir, '.anvilos/state/workflows/Cartly-Checkout.json', v1);
    const before = readFileSync(file, 'utf8');
    assert.equal(runEngine(['delivery', 'import-workflow', 'Cartly-Checkout', '--type', 'feature', '--size', 'standard'], { cwd: dir }).status, 1, 'uppercase id needs --as');
    const r = runEngine(['delivery', 'import-workflow', 'Cartly-Checkout', '--as', 'cartly-checkout', '--type', 'feature', '--size', 'standard', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(readFileSync(file, 'utf8'), before);
    const s = readDelivery(dir, 'cartly-checkout');
    assert.equal(s.phases.find(p => p.id === '01-discovery').status, 'completed');
    assert.equal(s.decisions[0].decision, 'Use Stripe');
    assert.ok(s.assumptions.includes('EU only'));
    assert.ok(s.issues.some(i => /API key pending/.test(i)));
    assert.ok(s.issues.some(i => /design.*re-confirm/i.test(i)));
    assert.ok(s.decisions.some(d => /custom-step/.test(d.decision)));
    assert.equal(s.approvals.length, 0);
  } finally { cleanup(dir); }
});

test('the engine runs when started through a linked folder', async () => {
  const { symlinkSync, mkdtempSync, rmSync } = await import('node:fs');
  const { spawnSync } = await import('node:child_process');
  const os = await import('node:os');
  const p = await import('node:path');
  const { REPO_ROOT } = await import('../helpers/fixture.mjs');
  const tmp = mkdtempSync(p.join(os.tmpdir(), 'anvilos-link-'));
  const link = p.join(tmp, 'core');
  try {
    symlinkSync(p.join(REPO_ROOT, 'plugins', 'anvilos-core'), link, process.platform === 'win32' ? 'junction' : 'dir');
    const r = spawnSync(process.execPath, [p.join(link, 'engine', 'cli.mjs'), '--version'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^\d+\.\d+\.\d+/);
  } finally {
    try { (await import('node:fs')).unlinkSync(link); } catch { rmSync(link, { force: true }); }
    rmSync(tmp, { recursive: true, force: true });
  }
});
