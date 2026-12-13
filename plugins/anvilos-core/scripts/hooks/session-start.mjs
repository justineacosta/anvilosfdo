#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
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
function parseBranch(header) {
  if (!header.startsWith('## ')) return '';
  const h = header.slice(3);
  if (h.startsWith('HEAD (no branch)')) return '';
  const m = h.match(/^(?:No commits yet on |Initial commit on )(.+)$/);
  if (m) return m[1].trim();
  return h.split('...')[0].split(' ')[0].trim();
}
const input = readInput();
const cwd = path.resolve(input.cwd || process.cwd());
// One git spawn: `status --short --branch` gives the branch header plus the dirty list.
const [header = '', ...changes] = git(['status', '--short', '--branch'], cwd).split('\n');
const branch = parseBranch(header);
const dirty = changes.filter(Boolean).join('\n');
const packageFiles = ['package.json','pnpm-lock.yaml','yarn.lock','package-lock.json','bun.lockb','bun.lock','pyproject.toml','Cargo.toml','go.mod'].filter(f => existsSync(path.join(cwd, f))); // existence only: never read lockfiles
const context = [
  'Anvilos session context (read-only):',
  `Project directory: ${cwd}`,
  branch ? `Git branch: ${branch}` : 'Git branch: unavailable or not a Git repository',
  dirty ? 'Working tree: has uncommitted changes; preserve them.' : 'Working tree: clean or status unavailable.',
  packageFiles.length ? `Detected project markers: ${packageFiles.join(', ')}` : 'No common package/build marker detected.',
  'Inspect project instructions and current state before editing. Do not read or print .env files or secrets.'
];
// Active delivery summary (recovery after interruptions). Bounded, read-only, never fatal.
// Only load the engine when a delivery is marked active; most sessions have none.
if (existsSync(path.join(cwd, '.anvilos', 'active'))) try {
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
