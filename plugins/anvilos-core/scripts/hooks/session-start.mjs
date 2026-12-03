#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

function readInput() {
  try { return JSON.parse(readFileSync(0, 'utf8') || '{}'); }
  catch { return {}; }
}
function git(args, cwd) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 1500, windowsHide: true, shell: false });
  return r.status === 0 ? r.stdout.trim() : '';
}
const input = readInput();
const cwd = path.resolve(input.cwd || process.cwd());
const branch = git(['branch', '--show-current'], cwd);
const dirty = git(['status', '--short'], cwd);
const packageFiles = ['package.json','pnpm-lock.yaml','yarn.lock','package-lock.json','bun.lockb','bun.lock','pyproject.toml','Cargo.toml','go.mod'].filter(f => {
  try { return readFileSync(path.join(cwd, f)); } catch { return false; }
});
const context = [
  'Anvilos session context (read-only):',
  `Project directory: ${cwd}`,
  branch ? `Git branch: ${branch}` : 'Git branch: unavailable or not a Git repository',
  dirty ? 'Working tree: has uncommitted changes; preserve them.' : 'Working tree: clean or status unavailable.',
  packageFiles.length ? `Detected project markers: ${packageFiles.join(', ')}` : 'No common package/build marker detected.',
  'Inspect project instructions and current state before editing. Do not read or print .env files or secrets.'
];
// Active delivery summary (recovery after interruptions). Bounded, read-only, never fatal.
try {
  const store = await import('../../engine/lib/store.mjs');
  const id = store.getActive(cwd);
  if (id) {
    try {
      const { briefStatus } = await import('../../engine/lib/report.mjs');
      const state = store.load(cwd, id);
      context.push('', 'Active Anvilos delivery (engine state; reconcile before trusting it):', briefStatus(state, { now: () => new Date().toISOString() }), 'On resume, run `recover reconcile` (anvilos-core engine) before continuing work.');
    } catch (e) {
      context.push('', `Active Anvilos delivery ${id}: state could not be read (${e?.code || 'error'}); preserve the file and inspect it.`);
    }
  }
} catch { /* engine unavailable: keep the basic context */ }
process.stdout.write(JSON.stringify({ additionalContext: context.join('\n') }));
