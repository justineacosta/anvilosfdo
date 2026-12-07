// Path globs, project file listing and content fingerprints (used for ownership and evidence freshness).
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { git, isGitRepo } from './git.mjs';

const WILDCARD = /[*?]/;
/** Windows and macOS file systems are case-insensitive by default; ownership and scope matching follow that. */
export const CASE_INSENSITIVE_PATHS = process.platform === 'win32' || process.platform === 'darwin';
const FLAGS = CASE_INSENSITIVE_PATHS ? 'i' : '';
const fold = (p) => (CASE_INSENSITIVE_PATHS ? p.toLowerCase() : p);

export function normalizeGlob(g) {
  return String(g).replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
}

/** ** = any depth, * = within one segment, ? = one char. A pattern without wildcards matches the file or anything under it. */
export function globToRegExp(glob) {
  const g = normalizeGlob(glob);
  if (!WILDCARD.test(g)) {
    const lit = g.replace(/\/+$/, '').replace(/[.+^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`^${lit}(?:/.*)?$`, FLAGS);
  }
  let re = '';
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === '*' && g[i + 1] === '*') {
      if (g[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`, FLAGS);
}

export function matchesAny(file, globs) {
  const f = normalizeGlob(file);
  return (globs || []).some(g => globToRegExp(g).test(f));
}

function literalPrefix(glob) {
  const g = normalizeGlob(glob);
  const i = g.search(WILDCARD);
  if (i < 0) return g.replace(/\/+$/, '') + '/';
  return g.slice(0, i);
}

/** Conservative overlap test: true when either glob's literal prefix is a path prefix of the other's. */
export function globsOverlap(a, b) {
  for (const x of a || []) for (const y of b || []) {
    const px = fold(literalPrefix(x)), py = fold(literalPrefix(y));
    if (px === '' || py === '' || px.startsWith(py) || py.startsWith(px)) return true;
  }
  return false;
}

const SKIP_DIRS = new Set(['.git', 'node_modules', '.anvilos']);
const SECRET_FILE = /^\.env(\..+)?$/;
const SAFE_ENV = /^\.env\.(example|sample|template|dist)$/;
/** True for .env / .env.* files that may hold secrets (.env.example etc. are allowed). They are never read. */
export function isSecretFile(rel) {
  const base = normalizeGlob(rel).split('/').pop();
  return SECRET_FILE.test(base) && !SAFE_ENV.test(base);
}

/** Project files (forward slashes, sorted): git tracked + untracked-not-ignored, else a directory walk. Excludes .anvilos/. */
export function listProjectFiles(dir) {
  let files;
  if (isGitRepo(dir)) {
    const r = git(['ls-files', '-co', '--exclude-standard', '-z'], dir);
    files = r.stdout.split('\0').map(s => s.replace(/\r$/, '').trim()).filter(Boolean);
  } else {
    files = [];
    const walk = (d, relDir) => {
      let ents = [];
      try { ents = readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(path.join(d, e.name), relDir ? `${relDir}/${e.name}` : e.name); }
        else files.push(relDir ? `${relDir}/${e.name}` : e.name);
      }
    };
    walk(dir, '');
  }
  return [...new Set(files.map(normalizeGlob))].filter(f => !f.startsWith('.anvilos/') && !isSecretFile(f)).sort();
}

/** sha256 over sorted `path\0content\0` of project files matching globs (missing files hash as deleted). */
export function fingerprint(dir, globs) {
  const h = createHash('sha256');
  for (const f of listProjectFiles(dir).filter(f => matchesAny(f, globs))) {
    h.update(f); h.update('\0');
    try { h.update(readFileSync(path.join(dir, f))); } catch { h.update('<deleted>'); }
    h.update('\0');
  }
  return h.digest('hex');
}
