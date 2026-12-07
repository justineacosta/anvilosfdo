// Shared test helpers for engine unit tests, CLI tests and orchestration evals.
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ENGINE_CLI = path.join(REPO_ROOT, 'plugins', 'anvilos-core', 'engine', 'cli.mjs');
export const ENGINE_LIB = path.join(REPO_ROOT, 'plugins', 'anvilos-core', 'engine', 'lib');

function git(args, cwd) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', shell: false, windowsHide: true, timeout: 30000 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr}`);
  return r.stdout;
}

/** Create a temporary git repository containing `files` (relative path → content), committed. */
export function makeRepo(files = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'anvilos-fx-'));
  git(['init', '-q', '-b', 'main', '.'], dir);
  git(['config', 'user.email', 'test@example.com'], dir);
  git(['config', 'user.name', 'Anvilos Test'], dir);
  git(['config', 'commit.gpgsign', 'false'], dir);
  git(['config', 'core.autocrlf', 'false'], dir);
  for (const [rel, content] of Object.entries(files)) writeFile(dir, rel, content);
  git(['add', '-A'], dir);
  git(['commit', '-q', '--allow-empty', '-m', 'fixture'], dir);
  return dir;
}

/** Create an empty temporary directory (not a git repository). */
export function makeDir() {
  return mkdtempSync(path.join(os.tmpdir(), 'anvilos-dir-'));
}

export function writeFile(dir, rel, content) {
  const p = path.join(dir, rel);
  mkdirSync(path.dirname(p), { recursive: true });
  writeFileSync(p, content);
  return p;
}

export function writeJson(dir, rel, obj) {
  return writeFile(dir, rel, JSON.stringify(obj, null, 2));
}

export function readJson(dir, rel) {
  return JSON.parse(readFileSync(path.join(dir, rel), 'utf8'));
}

export function commitAll(dir, message = 'change') {
  git(['add', '-A'], dir);
  git(['commit', '-q', '--allow-empty', '-m', message], dir);
}

/** Run the engine CLI. `json` is parsed stdout when `--json` is among args and stdout parses. */
export function runEngine(args, { cwd, input, env } = {}) {
  const r = spawnSync(process.execPath, [ENGINE_CLI, ...args], {
    cwd, input, encoding: 'utf8', shell: false, windowsHide: true, timeout: 60000,
    env: { ...process.env, ...env },
  });
  let json = null;
  if (args.slice(0, args.includes('--') ? args.indexOf('--') : args.length).includes('--json')) { try { json = JSON.parse(r.stdout); } catch { json = null; } }
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, json };
}

/** Read a delivery's state file directly (tests only). */
export function readDelivery(dir, id) {
  return readJson(dir, path.join('.anvilos', 'deliveries', id, 'delivery.json'));
}

export function cleanup(dir) {
  if (dir) rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
}

/** A fixed test context for pure library calls. */
export function testCtx(overrides = {}) {
  let n = 0;
  return {
    now: () => new Date(Date.UTC(2026, 11, 3, 0, 0, n++)).toISOString(),
    actor: 'test',
    ...overrides,
  };
}
