import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { REPO_ROOT } from './helpers/fixture.mjs';

test('validator checks the full contract on every agent, with no pending escape, and every agent passes it', async () => {
  const { readFileSync, readdirSync, existsSync } = await import('node:fs');
  const { AGENT_CONTRACT_SECTIONS } = await import('../plugins/anvilos-core/engine/lib/registry.mjs');
  const src = readFileSync(path.join(REPO_ROOT, 'scripts', 'validate-ecosystem.mjs'), 'utf8');
  assert.doesNotMatch(src, /if\s*\(\s*!\s*\(\s*ROUTED_AGENTS\[plugin\]/, 'the contract check must not be limited to routed agents');
  assert.doesNotMatch(src, /AGENTS_PENDING/, 'no pending list in the validator');
  const SECTIONS =['Role', 'Responsibilities', 'Scope boundaries', 'Inputs', 'Outputs', 'Skills', 'Tools', 'Permissions', 'Dependencies', 'Quality expectations', 'Handoff', 'Completion criteria', 'Method', 'Required report'];
  const incomplete = new Set();
  for (const plugin of readdirSync(path.join(REPO_ROOT, 'plugins'))) {
    const dir = path.join(REPO_ROOT, 'plugins', plugin, 'agents');
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      const text = readFileSync(path.join(dir, f), 'utf8');
      if (SECTIONS.some(s => !new RegExp(`^## ${s}[ \\t]*$`, 'm').test(text))) incomplete.add(`${plugin}:${f.replace(/\.md$/, '')}`);
    }
  }
  assert.deepEqual(AGENT_CONTRACT_SECTIONS, SECTIONS, 'the registry list is the 14-section contract');
  assert.deepEqual([...incomplete], []);
});

test('structural validator runs and passes on this repository', () => {
  const r = spawnSync(process.execPath, [path.join(REPO_ROOT, 'scripts', 'validate-ecosystem.mjs')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  assert.match(r.stdout, /Anvilos structural validation: PASS/);
});
