// Project Intelligence: deterministic facts about the target repository (.anvilos/project.json).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { gitHead } from './git.mjs';
import { readAnvilosJson, writeAnvilosJson } from './store.mjs';

export const MARKERS = {
  'Next.js': ['next.config.js', 'next.config.mjs', 'next.config.ts'],
  'Vite': ['vite.config.js', 'vite.config.ts', 'vite.config.mjs'],
  'React': ['src/App.tsx', 'src/App.jsx'],
  'Vue': ['vite.config.ts', 'vue.config.js'],
  'Angular': ['angular.json'],
  'SvelteKit': ['svelte.config.js', 'svelte.config.ts'],
  'Node.js': ['package.json'],
  'Python': ['pyproject.toml', 'requirements.txt'],
  'Rust': ['Cargo.toml'],
  'Go': ['go.mod'],
  'Laravel': ['artisan'],
  'Docker': ['Dockerfile', 'compose.yaml', 'docker-compose.yml'],
  'Supabase': ['supabase/config.toml'],
  'Prisma': ['prisma/schema.prisma'],
};

const CI_FILES = ['.gitlab-ci.yml', 'azure-pipelines.yml', '.circleci/config.yml', 'Jenkinsfile', 'bitbucket-pipelines.yml'];
const TEST_DIRS = ['test', 'tests', '__tests__', 'spec', 'e2e', 'cypress', 'playwright'];
const SECRET_FILE = /^\.env(\..+)?$/;
const SAFE_ENV = /^\.env\.(example|sample|template|dist)$/;

export function detectTechnologies(dir) {
  return Object.entries(MARKERS).filter(([, cands]) => cands.some(p => existsSync(path.join(dir, p)))).map(([n]) => n);
}

function readPackage(dir) {
  try { return JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8')); } catch { return null; }
}

/** Inspect the project and write .anvilos/project.json. Never reads secret files. */
export function discoverProject(dir, now = () => new Date().toISOString()) {
  const pkg = readPackage(dir);
  const has = (f) => existsSync(path.join(dir, f));
  const packageManager = has('pnpm-lock.yaml') ? 'pnpm' : has('yarn.lock') ? 'yarn' : (has('bun.lockb') || has('bun.lock')) ? 'bun' : pkg ? 'npm' : null;
  const s = pkg?.scripts || {};
  const scripts = {};
  if (s.test) scripts.test = s.test;
  if (s.build) scripts.build = s.build;
  if (s.lint) scripts.lint = s.lint;
  if (s.typecheck || s['type-check']) scripts.typecheck = s.typecheck || s['type-check'];
  const ci = [];
  const wf = path.join(dir, '.github', 'workflows');
  if (existsSync(wf)) for (const f of readdirSync(wf).sort()) if (/\.ya?ml$/.test(f)) ci.push(`.github/workflows/${f}`);
  for (const f of CI_FILES) if (has(f)) ci.push(f);
  const ws = pkg?.workspaces;
  const workspaces = Array.isArray(ws) ? ws : Array.isArray(ws?.packages) ? ws.packages : [];
  let rootEntries = [];
  try { rootEntries = readdirSync(dir); } catch { /* unreadable */ }
  const knowledge = {
    observedAt: now(),
    gitHead: gitHead(dir),
    technologies: detectTechnologies(dir),
    packageManager,
    packageName: pkg?.name ?? null,
    scripts,
    ci,
    testDirs: TEST_DIRS.filter(has),
    workspaces,
    secretFilesPresent: rootEntries.filter(f => SECRET_FILE.test(f) && !SAFE_ENV.test(f)).sort(),
    stale: false,
  };
  writeAnvilosJson(dir, 'project.json', knowledge);
  return knowledge;
}

/** Read .anvilos/project.json; `stale` is recomputed against the current HEAD. */
export function readKnowledge(dir) {
  const k = readAnvilosJson(dir, 'project.json');
  if (!k) return null;
  return { ...k, stale: k.gitHead !== gitHead(dir) };
}
