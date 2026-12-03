import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

test('hooks.json PreToolUse matcher is Bash and uses plugin root', () => {
  const h = JSON.parse(readFileSync(path.join(REPO_ROOT, 'plugins/anvilos-core/hooks/hooks.json'), 'utf8')).hooks;
  assert.equal(h.PreToolUse[0].matcher, 'Bash');
  assert.match(h.PreToolUse[0].hooks[0].command, /\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/hooks\/pre-tool-guard\.mjs/);
  assert.ok(h.PreToolUse[0].hooks[0].timeout <= 5);
  assert.ok(h.SessionStart && h.SubagentStart);
});
