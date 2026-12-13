import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { makeRepo, makeDir, cleanup, runEngine, REPO_ROOT } from './helpers/fixture.mjs';

const HOOKS = path.join(REPO_ROOT, 'plugins', 'anvilos-core', 'scripts', 'hooks');
const runHook = (name, input) => spawnSync(process.execPath, [path.join(HOOKS, name)], { input, encoding: 'utf8', timeout: 10000 });

test('hook script fails open on garbage stdin', () => {
  const r = runHook('pre-tool-guard.mjs', 'nope');
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});

test('pre-tool guard asks on sensitive Bash and is silent otherwise', () => {
  const dir = makeDir();
  try {
    const ask = runHook('pre-tool-guard.mjs', JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'terraform destroy' }, cwd: dir }));
    assert.equal(ask.status, 0);
    const out = JSON.parse(ask.stdout);
    assert.equal(out.hookSpecificOutput.permissionDecision, 'ask');
    assert.ok(!/"allow"|"deny"/.test(ask.stdout));
    const quiet = runHook('pre-tool-guard.mjs', JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'ls' }, cwd: dir }));
    assert.equal(quiet.stdout, '');
  } finally { cleanup(dir); }
});

test('session-start includes active delivery brief when present', () => {
  const dir = makeRepo({ 'package.json': '{}' });
  try {
    const before = JSON.parse(runHook('session-start.mjs', JSON.stringify({ cwd: dir })).stdout);
    assert.doesNotMatch(before.additionalContext, /Active Anvilos delivery/);
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small', '--title', 'Fix totals'], { cwd: dir });
    const r = runHook('session-start.mjs', JSON.stringify({ cwd: dir }));
    assert.equal(r.status, 0);
    const ctx = JSON.parse(r.stdout).additionalContext;
    assert.match(ctx, /Anvilos session context/);
    assert.match(ctx, /Active Anvilos delivery/);
    assert.match(ctx, /Fix totals/);
    assert.match(ctx, /Contract missing: q01, q03, q07, q08/);
    assert.match(ctx, /recover reconcile/);
  } finally { cleanup(dir); }
});

test('session-start survives a corrupt delivery file', () => {
  const dir = makeDir();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
    const f = path.join(dir, '.anvilos', 'deliveries', 'd1', 'delivery.json');
    require_write(f, '{broken');
    const r = runHook('session-start.mjs', JSON.stringify({ cwd: dir }));
    assert.equal(r.status, 0);
    assert.match(JSON.parse(r.stdout).additionalContext, /could not be read/);
  } finally { cleanup(dir); }
});

function require_write(f, text) { spawnSync(process.execPath, ['-e', `require('fs').writeFileSync(${JSON.stringify(f)}, ${JSON.stringify(text)})`]); }

test('hooks.json uses exec form, one Bash|PowerShell matcher and the plugin root', () => {
  const h = JSON.parse(readFileSync(path.join(REPO_ROOT, 'plugins/anvilos-core/hooks/hooks.json'), 'utf8')).hooks;
  assert.equal(h.PreToolUse.length, 1);
  assert.equal(h.PreToolUse[0].matcher, 'Bash|PowerShell');
  assert.ok(h.SessionStart && h.SubagentStart);
  for (const [event, groups] of Object.entries(h)) for (const g of groups) for (const hook of g.hooks) {
    // Exec form: no shell (Git Bash on Windows) is spawned in front of node.
    assert.equal(hook.command, 'node', `${event} runs node directly`);
    assert.equal(hook.args.length, 1, `${event} passes the script as one argument`);
    assert.match(hook.args[0], /^\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/hooks\/[a-z-]+\.mjs$/);
    assert.ok(hook.timeout <= 5);
  }
});

test('pre-tool guard: PowerShell sensitive asks; other tools are ignored', () => {
  const dir = makeDir();
  try {
    const ask = runHook('pre-tool-guard.mjs', JSON.stringify({ tool_name: 'PowerShell', tool_input: { command: 'npm publish' }, cwd: dir }));
    assert.equal(JSON.parse(ask.stdout).hookSpecificOutput.permissionDecision, 'ask');
    const other = runHook('pre-tool-guard.mjs', JSON.stringify({ tool_name: 'Read', tool_input: { command: 'terraform destroy' }, cwd: dir }));
    assert.equal(other.stdout, '');
  } finally { cleanup(dir); }
});

test('pre-tool guard: project extra patterns apply', () => {
  const dir = makeDir();
  try {
    mkdirSync(path.join(dir, '.anvilos'), { recursive: true });
    writeFileSync(path.join(dir, '.anvilos', 'config.json'), JSON.stringify({ sensitiveOperations: { extraPatterns: ['^make\\s+nuke'] } }));
    const r = runHook('pre-tool-guard.mjs', JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'make nuke' }, cwd: dir }));
    assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, 'ask');
    assert.match(r.stdout, /project:/);
  } finally { cleanup(dir); }
});

test('session-start reports branch and dirty state from one git call', () => {
  const dir = makeRepo({ 'package.json': '{}' });
  try {
    const clean = JSON.parse(runHook('session-start.mjs', JSON.stringify({ cwd: dir })).stdout).additionalContext;
    assert.match(clean, /Git branch: \S+/);
    assert.match(clean, /Detected project markers: package\.json/);
    require_write(path.join(dir, 'new.txt'), 'x');
    const dirty = JSON.parse(runHook('session-start.mjs', JSON.stringify({ cwd: dir })).stdout).additionalContext;
    assert.match(dirty, /has uncommitted changes/);
  } finally { cleanup(dir); }
});

test('pre-tool guard stays within a latency budget', () => {
  // Relative to bare node start-up, and robust to a loaded machine (the full suite runs files in parallel):
  // samples are interleaved and the fastest of 7 is compared, so a load spike can't fail the check.
  // The guard may add at most 60 ms, or 60% of node's own start-up when that is slower.
  const time = fn => { const t = process.hrtime.bigint(); fn(); return Number(process.hrtime.bigint() - t) / 1e6; };
  const dir = makeDir();
  try {
    const base = [], guard = [];
    for (let i = 0; i < 7; i++) {
      base.push(time(() => spawnSync(process.execPath, ['-e', '0'])));
      guard.push(time(() => runHook('pre-tool-guard.mjs', JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'ls -la' }, cwd: dir }))));
    }
    const b = Math.min(...base), g = Math.min(...guard);
    assert.ok(g - b < Math.max(60, b * 0.6), `guard ${g.toFixed(0)} ms vs node ${b.toFixed(0)} ms (fastest of 7)`);
  } finally { cleanup(dir); }
});
