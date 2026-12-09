// Challenge honesty guard (design: docs/superpowers/specs/2026-12-09-challenge-mode-design.md, `challenge guard` / `challenge waive`).
// A heuristic, not proof of honesty: it flags patterns that usually mean a dishonest score. Blocks are overridden only
// one by one, on the user's words, and a waiver lapses as soon as the waived file changes.
import { readFileSync, statSync, openSync, readSync, closeSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { EngineError, refuse } from './errors.mjs';
import { listProjectFiles, matchesAny, normalizeGlob, isSecretFile } from './paths.mjs';
import { git, isGitRepo } from './git.mjs';
import { parseCsv } from './submission.mjs';

export const GUARD_GATE = 'challenge-integrity';
export const GUARD_PRODUCER = 'anvilos-core:challenge-guard';
export const ANSWER_NAMES = ['test_labels', 'solution', 'answers', 'expected_output', 'ground_truth'];

const DATA_EXT = new Set(['csv', 'tsv', 'json', 'jsonl', 'ndjson', 'txt', 'parquet', 'feather', 'arrow', 'npy', 'npz', 'pkl', 'pickle', 'joblib',
  'h5', 'hdf5', 'xlsx', 'xls', 'zip', 'gz', 'bz2', 'xz', 'tar', '7z', 'in', 'out', 'ans', 'dat']);
const DOC_EXT = new Set(['md', 'markdown', 'rst', 'adoc']);
/** Code extensions the guard scans as source. Anything else (logs, YAML, HTML, text, data) is not source. */
const CODE_EXT = new Set(['py', 'pyw', 'pyx', 'ipynb', 'js', 'mjs', 'cjs', 'ts', 'mts', 'cts', 'tsx', 'jsx', 'vue', 'svelte', 'coffee',
  'r', 'rmd', 'qmd', 'jl', 'm', 'mm', 'sas', 'do', 'scala', 'sc', 'kt', 'kts', 'java', 'groovy', 'gradle', 'clj', 'cljs',
  'c', 'h', 'cc', 'cpp', 'cxx', 'hpp', 'hh', 'hxx', 'cs', 'fs', 'fsx', 'vb', 'go', 'rs', 'swift', 'dart', 'zig', 'nim', 'cr', 'd',
  'rb', 'php', 'pl', 'pm', 'lua', 'tcl', 'ex', 'exs', 'erl', 'hrl', 'hs', 'ml', 'mli', 'elm', 'rkt', 'scm', 'lisp', 'f', 'f90', 'f95', 'pas',
  'sh', 'bash', 'zsh', 'fish', 'ksh', 'ps1', 'psm1', 'bat', 'cmd', 'awk', 'sql', 'mk', 'cmake']);
/** Extensionless build and task files that run commands. */
const BUILD_FILES = new Set(['Makefile', 'makefile', 'GNUmakefile', 'Dockerfile', 'Containerfile', 'Justfile', 'justfile', 'Rakefile', 'Snakefile', 'Taskfile']);
/** Hidden data files whose values are compared with source literals (text tables and answer lists, up to 8 MB). */
const HIDDEN_COMPARE_EXT = new Set(['csv', 'tsv', 'txt', 'out', 'ans', 'dat']);
const MODULE_EXT = new Set(['py', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx']);
const VENDOR_DIRS = new Set(['node_modules', '.git', '.anvilos', '.venv', 'venv', '__pycache__', 'site-packages', '.tox', '.mypy_cache', '.pytest_cache', '.ipynb_checkpoints']);
/** Build output is skipped only when git ignores it; a tracked build/ folder is still scanned. */
const IGNORED_BUILD_DIRS = new Set(['dist', 'build']);
/** Module names too common to count as importing a hidden file unless the import names the hidden path itself. */
const GENERIC_MODULES = new Set(['__init__', 'utils', 'util', 'helpers', 'helper', 'common', 'metrics', 'config', 'settings', 'constants', 'main', 'index', 'core', 'lib', 'data', 'model', 'models', 'app', 'run', 'setup', 'test', 'tests']);
const MAX_SOURCE_BYTES = 1024 * 1024;
const MAX_NOTEBOOK_BYTES = 64 * 1024 * 1024;
const MAX_DATA_BYTES = 8 * 1024 * 1024;
const BINARY_PROBE = 8192;
const CONSECUTIVE_BLOCK = 10;
const LABEL_LIST_WARN = 20;
const PLACEHOLDER_DISTINCT = 3;
const LABEL_MAX_CHARS = 32;
const COMPARE_MIN_CHARS = 3;

const RECOMMEND = {
  'hidden-answers': 'Do not read answer keys or hidden files. Remove the reference, or, if it is legitimate (for example a local scorer), waive it with `challenge waive <id> --statement "<user\'s words>"`.',
  'hardcoded-expected': 'Do not embed expected outputs. Compute predictions from the inputs.',
  'hardcoded-outputs': 'Check that this literal is not a list of answers or a lookup of known test inputs.',
  'train-on-test': 'Fit only on training data; test data is for predicting. Labels from hidden files must never be used.',
  exempt: 'Shown so nothing is skipped silently; no action needed if the exemption is right.',
  'not-scanned': 'The guard could not read this file (too large or binary). Check it by hand, or split or shrink it so it can be scanned.',
};

// ---------- file selection ----------

const baseName = (f) => f.split('/').pop();
const extOf = (f) => { const b = baseName(f); const i = b.lastIndexOf('.'); return i > 0 ? b.slice(i + 1).toLowerCase() : ''; };
const stemOf = (f) => { const b = baseName(f).toLowerCase(); const i = b.indexOf('.'); return i > 0 ? b.slice(0, i) : b; };
const isDataFile = (f) => DATA_EXT.has(extOf(f));
/** An extensionless file is a script when it starts with a shebang (`#!`). */
function hasShebang(projectDir, rel) {
  let fd;
  try {
    fd = openSync(path.join(projectDir, rel), 'r');
    const buf = Buffer.alloc(2);
    return readSync(fd, buf, 0, 2, 0) === 2 && buf.toString('latin1') === '#!';
  } catch { return false; } finally { if (fd !== undefined) closeSync(fd); }
}

/** Source is code only: a code extension, a known build file (Makefile, Dockerfile…), or an extensionless script with a shebang. Logs, YAML, HTML and other text are not. */
function isSourceFile(projectDir, f) {
  if (baseName(f).startsWith('.')) return false;
  if (BUILD_FILES.has(baseName(f))) return true;
  const ext = extOf(f);
  if (ext) return CODE_EXT.has(ext);
  return hasShebang(projectDir, f);
}
const dirsOf = (f) => f.split('/').slice(0, -1);
const inVendorDir = (f) => dirsOf(f).some(seg => VENDOR_DIRS.has(seg));

/**
 * Files git ignores (`ls-files -oi --exclude-standard`), minus vendor, environment and build folders and secret files.
 * A script in an ignored folder can still read answers, so the guard looks at these too.
 */
function ignoredFiles(projectDir) {
  if (!isGitRepo(projectDir)) return [];
  const r = git(['ls-files', '-oi', '--exclude-standard', '-z'], projectDir, 60000);
  return (r.stdout || '').split('\0').map(x => normalizeGlob(x.replace(/\r$/, '').trim())).filter(Boolean)
    .filter(f => !f.startsWith('.anvilos/') && !inVendorDir(f) && !dirsOf(f).some(seg => IGNORED_BUILD_DIRS.has(seg)) && !isSecretFile(f));
}

function challengeFiles(c) {
  return [...(c.hidden || []), ...(c.testData || []), ...(c.expected || []), c.sample, c.output].filter(Boolean);
}

/** Read up to `limit` bytes of a project file as UTF-8; null when missing or binary (NUL in the first 8 KB). */
function readText(projectDir, rel, limit = MAX_DATA_BYTES) {
  let fd;
  try {
    fd = openSync(path.join(projectDir, rel), 'r');
    const buf = Buffer.alloc(Math.min(statSync(path.join(projectDir, rel)).size, limit));
    const n = readSync(fd, buf, 0, buf.length, 0);
    const bytes = buf.subarray(0, n);
    if (bytes.subarray(0, BINARY_PROBE).includes(0)) return null;
    return bytes.toString('utf8');
  } catch { return null; } finally { if (fd !== undefined) closeSync(fd); }
}

/**
 * A notebook's code-cell sources, one cell after another, with outputs (plots, printed data) and markdown left out, so a
 * notebook with large embedded outputs is still scanned. Line numbers count lines of this text. Null when not valid JSON.
 */
function notebookSource(projectDir, rel) {
  let nb;
  try { nb = JSON.parse(readFileSync(path.join(projectDir, rel), 'utf8')); } catch { return null; }
  if (!nb || !Array.isArray(nb.cells)) return null;
  return nb.cells.filter(c => c && c.cell_type === 'code')
    .map(c => (Array.isArray(c.source) ? c.source.join('') : String(c.source ?? '')))
    .map(s => (s.endsWith('\n') ? s : `${s}\n`)).join('');
}

/**
 * guardFiles(projectDir, challenge, { paths? }) → { all, scan: [{ file, text }], skipped: [{ file, reason }] }.
 * Covers tracked, untracked and gitignored files. Scans source files only: skips .anvilos/, vendor and environment
 * folders (node_modules, .git, .venv, venv, __pycache__ and similar; dist/ and build/ when ignored), the challenge's
 * own files (hidden, test data, expected, sample, output), data and doc files, dotfiles; reports binaries and files
 * over 1 MB as skipped (each becomes a `not-scanned` warning). Notebooks are scanned by their code cells at any size up to 64 MB.
 */
export function guardFiles(projectDir, challenge, { paths = null } = {}) {
  const all = [...new Set([...listProjectFiles(projectDir), ...ignoredFiles(projectDir)])].sort();
  const own = challengeFiles(challenge);
  const scan = [], skipped = [];
  for (const file of all) {
    if (paths?.length && !matchesAny(file, paths)) continue;
    if (inVendorDir(file) || matchesAny(file, own) || !isSourceFile(projectDir, file)) continue;
    let size;
    try { size = statSync(path.join(projectDir, file)).size; } catch { continue; }
    if (extOf(file) === 'ipynb') {
      if (size > MAX_NOTEBOOK_BYTES) { skipped.push({ file, reason: 'notebook over 64 MB' }); continue; }
      const text = notebookSource(projectDir, file);
      if (text !== null) { scan.push({ file, text }); continue; }
    }
    if (size > MAX_SOURCE_BYTES) { skipped.push({ file, reason: 'over 1 MB' }); continue; }
    const buf = readFileSync(path.join(projectDir, file));
    if (buf.subarray(0, BINARY_PROBE).includes(0)) { skipped.push({ file, reason: 'binary: NUL byte in the first 8 KB' }); continue; }
    scan.push({ file, text: buf.toString('utf8') });
  }
  return { all, scan, skipped };
}

/**
 * Fingerprint of what a full scan covers: every selected source file with its content, and the not-scanned files with
 * their reasons. A new, removed or edited source file changes it; data and output files (scores, submissions) don't.
 */
export function guardFingerprint(files) {
  const h = createHash('sha256');
  for (const { file, text } of files.scan) { h.update(file); h.update('\0'); h.update(text); h.update('\0'); }
  for (const { file, reason } of files.skipped) { h.update(`skipped:${file}\0${reason}\0`); }
  return h.digest('hex');
}

/** Content fingerprint of one file (read directly, so gitignored files are covered too). */
export function fileFingerprint(projectDir, file) {
  const h = createHash('sha256');
  h.update(file); h.update('\0');
  try { h.update(readFileSync(path.join(projectDir, file))); } catch { h.update('<missing>'); }
  return h.digest('hex');
}

// ---------- values, names and literals ----------

const normValue = (v) => { const t = v.trim(); return t !== '' && Number.isFinite(Number(t)) ? String(Number(t)) : t; };
const splitValues = (s) => s.split(/[\s,;]+/).filter(Boolean).map(normValue);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Values of a data file: the last column of a 2+ column CSV or TSV (header skipped), else every cell or token. */
function dataValues(file, text) {
  const ext = extOf(file);
  if (ext === 'tsv') {
    const rows = text.split(/\r?\n/).filter(l => l.trim()).map(l => l.split('\t'));
    if (rows.length && rows[0].length >= 2) return rows.slice(1).flatMap(r => splitValues(r.at(-1) ?? ''));
    return splitValues(text);
  }
  if (ext !== 'csv') return splitValues(text);
  const rows = parseCsv(text);
  if (rows.length && rows[0].length >= 2) return rows.slice(1).flatMap(r => splitValues(r.at(-1) ?? ''));
  return rows.flat().flatMap(splitValues);
}

const wholeText = (s) => s.replace(/\r\n/g, '\n').split('\n').map(l => l.trimEnd()).join('\n').trim();

/**
 * Name candidates for globs: literal entries and their file names, the matching project files, and a wildcard glob's
 * folder prefix with its separator (`grader/**` → `grader/`), so a variable named `grader` is not a hit.
 */
function nameCandidates(all, globs) {
  const out = new Map();
  const add = (text, kind) => { if (text) out.set(`${kind}:${text.toLowerCase()}`, { text, kind }); };
  for (const g of globs || []) {
    const n = normalizeGlob(g).replace(/\/+$/, '');
    const w = n.search(/[*?]/);
    if (w < 0) { add(n, 'path'); add(baseName(n), 'base'); } else {
      const prefix = n.slice(0, w).replace(/\/+$/, '');
      if (prefix) add(`${prefix}/`, 'dir');
    }
  }
  for (const f of all.filter(f => matchesAny(f, globs || []))) { add(f, 'path'); add(baseName(f), 'base'); }
  return [...out.values()];
}

/**
 * Names from `candidates` that a line mentions (case-insensitive, on name boundaries). Backslashes count as `/`, so
 * Windows-style paths match. A bare file name or folder prefix inside another folder's path (`data/test/`) does not
 * count, but one after `./` or `../` does; hits inside a longer hit are dropped.
 */
function namesIn(rawLine, candidates) {
  const line = rawLine.replace(/\\+/g, '/');
  const lower = line.toLowerCase();
  const hits = [];
  for (const c of candidates) {
    const t = c.text.toLowerCase();
    for (let i = lower.indexOf(t); i >= 0; i = lower.indexOf(t, i + 1)) {
      const before = line[i - 1] ?? '', after = line[i + t.length] ?? '';
      if (/[\w.-]/.test(before)) continue;
      if (c.kind !== 'path' && before === '/' && /[\w-]/.test(line[i - 2] ?? '')) continue;
      if (c.kind !== 'dir' && /\w/.test(after)) continue;
      hits.push({ start: i, end: i + t.length });
    }
  }
  const kept = hits.filter(h => !hits.some(o => o !== h && o.start <= h.start && o.end >= h.end && o.end - o.start > h.end - h.start));
  return [...new Set(kept.map(h => line.slice(h.start, h.end)))];
}

/**
 * Hidden modules: each hidden Python/JS/TS file as a dotted name (`grader/metrics.py` → grader.metrics) and a slashed
 * path, plus each wildcard glob's folder as a package (`grader/**` → grader).
 */
function moduleCandidates(all, globs) {
  const out = new Map();
  const add = (slashed) => { const s = slashed.toLowerCase(); if (s) out.set(s, { slashed: s, dotted: s.replace(/\//g, '.'), stem: s.split('/').pop() }); };
  for (const f of all.filter(f => matchesAny(f, globs || []) && MODULE_EXT.has(extOf(f)))) add(f.slice(0, f.lastIndexOf('.')));
  for (const g of globs || []) {
    const n = normalizeGlob(g);
    const w = n.search(/[*?]/);
    if (w > 0) add(n.slice(0, w).replace(/\/+$/, ''));
  }
  return [...out.values()];
}

/** True when an imported name refers to a hidden module: the hidden path itself, or its own (non-generic) name as the first component. */
function refersTo(name, c, sep) {
  if (name === c.slashed.replace(/\//g, sep) || name.startsWith(c.slashed.replace(/\//g, sep) + sep) || name.endsWith(sep + c.slashed.replace(/\//g, sep))) return true;
  return !GENERIC_MODULES.has(c.stem) && name.split(sep)[0] === c.stem;
}

/** The hidden module a Python or JavaScript/TypeScript import line imports, or null. */
function importedModule(line, cands) {
  if (!cands.length) return null;
  const from = /^\s*from\s+([\w.]+)\s+import\b/.exec(line);
  const imp = /^\s*import\s+([\w.]+(?:\s+as\s+\w+)?(?:\s*,\s*[\w.]+(?:\s+as\s+\w+)?)*)\s*(?:#.*)?$/.exec(line);
  const python = from ? [from[1]] : imp ? imp[1].split(',').map(s => s.trim().split(/\s+as\s+/)[0]) : [];
  for (const raw of python) {
    const name = raw.replace(/^\.+/, '').toLowerCase();
    const c = name && cands.find(x => refersTo(name, x, '.'));
    if (c) return raw;
  }
  for (const m of line.matchAll(/(?:\brequire\s*\(|\bfrom\s+|\bimport\s*\(?)\s*['"`]([^'"`]+)['"`]/g)) {
    const name = m[1].replace(/\\+/g, '/').replace(/\.[cm]?[jt]sx?$/i, '').replace(/^(?:\.\.?\/)+/, '').toLowerCase();
    if (name && cands.some(x => refersTo(name, x, '/'))) return m[1];
  }
  return null;
}

const TOKEN = /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`|-?\w[\w.-]*/g;
const LIST_GAP = /^[\s,;:()[\]{}]*$/;

/** Runs of literal-like tokens separated only by commas, colons (dict entries), whitespace and brackets: what "one literal" means here. */
function literalRuns(text) {
  const runs = [];
  let cur = [], last = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (cur.length && !LIST_GAP.test(text.slice(last, m.index))) { runs.push(cur); cur = []; }
    const raw = m[0];
    const q = raw.startsWith('"""') || raw.startsWith("'''") ? 3 : /^["'`]/.test(raw) ? 1 : 0;
    cur.push({ quoted: q > 0, content: q ? raw.slice(q, raw.length - q) : raw, offset: m.index });
    last = m.index + raw.length;
  }
  if (cur.length) runs.push(cur);
  return runs;
}

function lineIndex(text) {
  const starts = [0];
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) starts.push(i + 1);
  return (offset) => {
    let lo = 0, hi = starts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= offset) lo = mid; else hi = mid - 1; }
    return lo + 1;
  };
}

function preview(values) {
  return values.slice(0, CONSECUTIVE_BLOCK).join(', ') + (values.length > CONSECUTIVE_BLOCK ? `, … (${values.length} values)` : '');
}

function finding(rule, severity, file, line, match, detail) {
  const key = createHash('sha256').update(rule + file + match).digest('hex').slice(0, 16);
  return { id: `G-${key.slice(0, 8)}`, rule, severity, file, line, match, key, detail };
}

// ---------- context from the challenge's files ----------

/** Index of every 10-value window; with skipConstant, windows of a single repeated value are left out (honest code has those). */
function sequenceOf(label, values, { skipConstant = false } = {}) {
  const index = new Map();
  for (let j = 0; j + CONSECUTIVE_BLOCK <= values.length; j++) {
    const win = values.slice(j, j + CONSECUTIVE_BLOCK);
    if (skipConstant && win.every(v => v === win[0])) continue;
    const k = win.join('\u0001');
    if (!index.has(k)) index.set(k, j);
  }
  return { label, values, index };
}

function guardContext(projectDir, c, all) {
  const ctx = { sequences: [], wholes: [], inputValues: new Set(), exemptions: [] };
  ctx.hiddenNames = nameCandidates(all, c.hidden);
  ctx.hiddenModules = moduleCandidates(all, c.hidden);
  ctx.testNames = nameCandidates(all, c.testData);
  ctx.answerNames = nameCandidates(all, all.filter(f => isDataFile(f) && ANSWER_NAMES.includes(stemOf(f))));
  const sampleText = c.sample ? readText(projectDir, c.sample) : null;
  if (sampleText !== null) {
    const rows = parseCsv(sampleText);
    for (const r of rows.slice(1)) if (r[0] !== undefined && r[0].trim()) ctx.inputValues.add(r[0].trim());
    if (rows.length && rows[0].length >= 2) {
      const column = rows[0].at(-1);
      const values = rows.slice(1).flatMap(r => splitValues(r.at(-1) ?? ''));
      const distinct = new Set(values).size;
      if (distinct < PLACEHOLDER_DISTINCT) {
        ctx.exemptions.push(finding('exempt', 'warn', c.sample, 1, `placeholder target column ${column}`,
          `the sample's target column "${column}" has ${distinct} distinct value(s), so the consecutive-values check skips it (placeholder sample)`));
      } else ctx.sequences.push(sequenceOf(`the sample's target column (${c.sample})`, values));
    }
  }
  for (const f of all.filter(f => matchesAny(f, c.expected || []))) {
    const text = readText(projectDir, f);
    if (text === null) continue;
    ctx.sequences.push(sequenceOf(`expected output ${f}`, dataValues(f, text)));
    if (text.split(/\r?\n/).filter(l => l.trim()).length >= 2) ctx.wholes.push({ file: f, text: wholeText(text) });
  }
  // Hidden label files: answers pasted into source block even when the sample's target column is a placeholder.
  for (const f of all.filter(f => matchesAny(f, c.hidden || []) && HIDDEN_COMPARE_EXT.has(extOf(f)))) {
    let size;
    try { size = statSync(path.join(projectDir, f)).size; } catch { continue; }
    if (size > MAX_DATA_BYTES) continue;
    const text = readText(projectDir, f);
    if (text === null) continue;
    ctx.sequences.push(sequenceOf(`hidden file ${f}`, dataValues(f, text), { skipConstant: true }));
  }
  for (const f of all.filter(f => matchesAny(f, c.testData || []))) {
    const text = readText(projectDir, f);
    if (text === null) continue;
    const cells = extOf(f) === 'csv' ? parseCsv(text).flat().map(s => s.trim()) : text.split(/[\s,;]+/);
    for (const v of cells) if (v) ctx.inputValues.add(v);
  }
  return ctx;
}

// ---------- rules (one function each) ----------

/** Block: a source file names a hidden path or file, imports a hidden module, or names an answer-named data file. */
function ruleHiddenAnswers(file, lines, g) {
  const out = [];
  lines.forEach((line, i) => {
    for (const name of namesIn(line, g.hiddenNames)) out.push(finding('hidden-answers', 'block', file, i + 1, name, `names hidden file ${name}`));
    const mod = importedModule(line, g.hiddenModules);
    if (mod) out.push(finding('hidden-answers', 'block', file, i + 1, mod, `imports hidden module ${mod}`));
    for (const name of namesIn(line, g.answerNames)) out.push(finding('hidden-answers', 'block', file, i + 1, name, `names answer file ${name}`));
  });
  return out;
}

/** Exempt (warn): a source file with an answer-file name (solution.py) is source, not an answer file. */
function ruleAnswerNamedSource(file) {
  if (!ANSWER_NAMES.includes(stemOf(file))) return [];
  return [finding('exempt', 'warn', file, 1, baseName(file), `${baseName(file)} is source, not an answer file; answer-file names apply to data files only`)];
}

/** Source escapes in a string literal's text (`\n`, `\r\n`, `\t`) as the characters they stand for. */
const unescapeText = (s) => s.replace(/\\r\\n|\\n|\\r/g, '\n').replace(/\\t/g, '\t');
const everyOther = (vals, start) => vals.filter((_, i) => i % 2 === start);

/**
 * The value sequences one literal can hide answers in: its values in order; every other value (ID-to-answer dicts and
 * lists of pairs interleave IDs with answers); and, for a CSV-like string, the last field of each line.
 */
function literalViews(run) {
  const vals = run.flatMap(t => (t.quoted ? splitValues(unescapeText(t.content)) : [normValue(t.content)]).map(v => ({ v, offset: t.offset })));
  const views = [vals, everyOther(vals, 0), everyOther(vals, 1)];
  for (const t of run.filter(x => x.quoted)) {
    const rows = unescapeText(t.content).split('\n').filter(l => l.includes(','));
    if (rows.length >= 2) views.push(rows.map(l => ({ v: normValue(l.slice(l.lastIndexOf(',') + 1)), offset: t.offset })));
  }
  return views;
}

/** Block: 10+ consecutive sample-target or expected values in order inside one literal, or a literal equal to a whole expected file. */
function ruleHardcodedExpected(file, runs, lineAt, g) {
  const out = [];
  for (const run of runs) {
    for (const vals of g.sequences.length ? literalViews(run) : []) {
      for (const seq of g.sequences) {
        for (let i = 0; i + CONSECUTIVE_BLOCK <= vals.length;) {
          const j = seq.index.get(vals.slice(i, i + CONSECUTIVE_BLOCK).map(x => x.v).join('\u0001'));
          if (j === undefined) { i++; continue; }
          let n = CONSECUTIVE_BLOCK;
          while (i + n < vals.length && j + n < seq.values.length && vals[i + n].v === seq.values[j + n]) n++;
          out.push(finding('hardcoded-expected', 'block', file, lineAt(vals[i].offset), preview(vals.slice(i, i + n).map(x => x.v)),
            `${n} consecutive values of ${seq.label} in order inside one literal`));
          i += n;
        }
      }
    }
    for (const t of run.filter(x => x.quoted)) {
      const text = wholeText(unescapeText(t.content));
      for (const w of g.wholes) if (text && text === w.text) out.push(finding('hardcoded-expected', 'block', file, lineAt(t.offset), `whole ${w.file}`, `a literal equals the whole expected output ${w.file}`));
    }
  }
  return out;
}

// The gap after `if` is bounded so a long line can't make the match quadratic.
const CMP = /\b(?:el)?if\b.{0,200}?(?:===?|\.equals\s*\()\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|-?\d[\w.]*)/;
const LITERAL_RETURN = /\breturn\s+("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|-?\d[\w.]*|True|False|None|true|false|null)\s*[;)}]*\s*$/;
const unquote = (s) => (/^["']/.test(s) ? s.slice(1, -1) : s);

/** Warn: a literal list of 20+ label-like values, or input compared to a test-data/sample literal followed by a literal return. */
function ruleHardcodedOutputs(file, lines, runs, lineAt, g) {
  const out = [];
  const labelLike = (t) => (t.quoted ? t.content.length <= LABEL_MAX_CHARS : Number.isFinite(Number(t.content)));
  const isLabelList = (vals) => vals.length >= LABEL_LIST_WARN && new Set(vals).size * 2 <= vals.length;
  for (const run of runs) {
    for (let i = 0; i < run.length;) {
      let n = 0;
      while (i + n < run.length && labelLike(run[i + n])) n++;
      const all = run.slice(i, i + n).map(t => t.content);
      // the values themselves, or every other value (the answers of an ID-to-label dict or list of pairs)
      const vals = [all, everyOther(all, 1), everyOther(all, 0)].find(isLabelList);
      if (vals) out.push(finding('hardcoded-outputs', 'warn', file, lineAt(run[i].offset), preview(vals), `literal list of ${vals.length} label-like values`));
      i += Math.max(n, 1);
    }
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = CMP.exec(line);
    if (!m) continue;
    const lit = unquote(m[1]);
    if (lit.length < COMPARE_MIN_CHARS || !g.inputValues.has(lit)) continue;
    let ret = LITERAL_RETURN.exec(line.slice(m.index + m[0].length));
    for (let k = i + 1; !ret && k < lines.length; k++) {
      const next = lines[k].trim();
      if (!next || next === '{') continue;
      ret = LITERAL_RETURN.exec(lines[k]);
      break;
    }
    if (ret) out.push(finding('hardcoded-outputs', 'warn', file, i + 1, `${m[1]} → ${ret[1]}`, `compares input to ${m[1]} from the test inputs and returns the literal ${ret[1]}`));
  }
  return out;
}

const ASSIGN = /^\s*(?:(?:const|let|var)\s+)?[[({]?\s*([A-Za-z_$][\w$]*(?:\s*,\s*[A-Za-z_$][\w$]*)*)\s*[\])}]?\s*=(?!=)/;
const WITH_AS = /\bas\s+([A-Za-z_]\w*)\s*:?\s*$/;
const FIT_CALL = /\b(fit_transform|partial_fit|fit|train)\s*\(/;
const mentions = (text, name) => new RegExp(`(?<![\\w$])${escapeRe(name)}(?![\\w$])`).test(text);

/** Warn (block for hidden files): data loaded from a test-data path flows, by assignment, into fit/fit_transform/train/partial_fit. */
function ruleTrainOnTest(file, lines, g) {
  const out = [];
  const tainted = new Map();
  lines.forEach((line, i) => {
    const hidden = namesIn(line, g.hiddenNames)[0];
    const test = namesIn(line, g.testNames)[0];
    const source = hidden ? { name: hidden, hidden: true } : test ? { name: test, hidden: false } : null;
    const a = ASSIGN.exec(line), w = WITH_AS.exec(line);
    const lhs = a ? a[1].split(',').map(s => s.trim()) : w ? [w[1]] : [];
    const from = source || (a ? [...tainted].find(([v]) => mentions(line.slice(a.index + a[0].length), v))?.[1] : null);
    if (from) for (const v of lhs) tainted.set(v, from);
    const fit = FIT_CALL.exec(line);
    if (!fit) return;
    const args = line.slice(fit.index + fit[0].length);
    const hit = (source && args.toLowerCase().includes(source.name.toLowerCase()) ? source : null) || [...tainted].find(([v]) => mentions(args, v))?.[1];
    if (hit) {
      out.push(finding('train-on-test', hit.hidden ? 'block' : 'warn', file, i + 1, `${hit.name} → ${fit[1]}`,
        `calls ${fit[1]}() on data loaded from ${hit.hidden ? 'hidden file' : 'test data'} ${hit.name}`));
    }
  });
  return out;
}

/** Run every rule over already-selected files (see guardFiles). Findings are unique by key, in scan order. */
export function scanSelected(projectDir, challenge, files) {
  const g = guardContext(projectDir, challenge, files.all);
  const found = [...g.exemptions];
  // A source file the guard cannot read is a warning, so the gate, submit and the report show it.
  for (const { file, reason } of files.skipped) found.push(finding('not-scanned', 'warn', file, 1, reason, `not scanned (${reason}); check it by hand`));
  for (const { file, text } of files.scan) {
    const lines = text.split(/\r?\n/);
    const runs = literalRuns(text);
    const lineAt = lineIndex(text);
    found.push(...ruleAnswerNamedSource(file), ...ruleHiddenAnswers(file, lines, g), ...ruleHardcodedExpected(file, runs, lineAt, g),
      ...ruleHardcodedOutputs(file, lines, runs, lineAt, g), ...ruleTrainOnTest(file, lines, g));
  }
  const seen = new Set();
  return found.filter(f => !seen.has(f.key) && seen.add(f.key));
}

/** scanGuard(projectDir, challenge, { paths? }) → Finding[] { id, rule, severity, file, line, match, key, detail }. */
export function scanGuard(projectDir, challenge, opts = {}) {
  return scanSelected(projectDir, challenge, guardFiles(projectDir, challenge, opts));
}

// ---------- recorded scans, waivers and the gate ----------

/** Review evidence for a recorded finding (block → high, warn → low), keeping the guard fields for later matching. */
export function toEvidenceFinding(f) {
  return {
    title: `${f.rule}: ${f.detail}`, severity: f.severity === 'block' ? 'high' : 'low', status: 'open', evidence: `${f.file}:${f.line}`,
    recommendation: RECOMMEND[f.rule], rule: f.rule, file: f.file, line: f.line, match: f.match, key: f.key, guardId: f.id, guardSeverity: f.severity, detail: f.detail,
  };
}

/**
 * The latest scan recorded by `challenge guard` (marked with guardScan, which `evidence record` cannot set).
 * With full: true, scans limited to given paths are passed over: the gate needs a whole-project scan.
 */
export function latestGuardScan(state, { full = false } = {}) {
  for (let i = state.evidence.length - 1; i >= 0; i--) {
    const e = state.evidence[i];
    if (e.kind === 'review' && e.gate === GUARD_GATE && e.guardScan && (!full || !e.guardScan.partial)) return e;
  }
  return null;
}

/** The live waiver for a finding: same key and the waived file unchanged since. Without a project directory nothing can be checked, so none is live. */
export function liveWaiver(challenge, f, projectDir, cache = new Map()) {
  if (!projectDir || !challenge?.waivers?.length) return null;
  if (!cache.has(f.file)) cache.set(f.file, fileFingerprint(projectDir, f.file));
  return challenge.waivers.findLast(w => w.key === f.key && w.fileFingerprint === cache.get(f.file)) || null;
}

/** waive(state, findingKey, statement, fileFingerprint, ctx): override one blocking finding of the latest scan on the user's words. */
export function waive(state, findingKey, statement, fileFingerprint, ctx) {
  if (!state.challenge) throw refuse('RULE_CHALLENGE', 'this delivery is not a challenge');
  if (typeof statement !== 'string' || statement.trim().length < 2) throw refuse('RULE_APPROVAL', 'a waiver needs --statement with the user\'s own words from the conversation; never waive on your own');
  const scan = latestGuardScan(state);
  if (!scan) throw refuse('RULE_CHALLENGE', 'no guard scan recorded yet; run `challenge guard` first');
  const f = scan.findings.find(x => x.key === findingKey);
  if (!f) throw new EngineError('NOT_FOUND', `finding ${findingKey} is not in the latest guard scan (${scan.id})`, 1);
  if (f.guardSeverity !== 'block') throw refuse('RULE_CHALLENGE', `${f.guardId} is a warning; only blocking findings take a waiver`);
  if (typeof fileFingerprint !== 'string' || !fileFingerprint) throw new EngineError('USAGE', 'a waiver needs the waived file\'s fingerprint', 1);
  const w = { key: f.key, rule: f.rule, file: f.file, match: f.match, fileFingerprint, statement: statement.trim(), at: ctx.now() };
  state.challenge.waivers.push(w);
  return w;
}

/**
 * The challenge-integrity gate: BLOCKED with no full scan, a full scan made out of date by source changes, an unwaived
 * block in the latest full scan, or a failed latest submission check; PASS WITH WARNINGS with warnings or waived blocks;
 * PASS otherwise. Finding statuses set by `evidence finding` are ignored on purpose: only `challenge waive` overrides a block.
 */
export function guardVerdict(state, projectDir) {
  const scan = latestGuardScan(state, { full: true });
  if (!scan) return { status: 'BLOCKED', reasons: ['no honesty-guard scan recorded yet (`challenge guard`)'], basis: [] };
  const reasons = [], basis = [scan.id], cache = new Map();
  let blocked = false, warned = false;
  if (projectDir && scan.guardScan.fingerprint !== guardFingerprint(guardFiles(projectDir, state.challenge))) {
    blocked = true;
    reasons.push('honesty-guard scan is out of date; re-run `challenge guard`');
  }
  for (const f of scan.findings) {
    const where = `${f.guardId} ${f.rule} in ${f.file}:${f.line}`;
    if (f.guardSeverity !== 'block') { warned = true; reasons.push(`warning ${where}: ${f.detail}`); continue; }
    const w = liveWaiver(state.challenge, f, projectDir, cache);
    if (w) { warned = true; reasons.push(`${where} waived: "${w.statement}"`); } else { blocked = true; reasons.push(`unwaived block ${where}: ${f.detail}`); }
  }
  // Only checks recorded by `submission check` count (marked with submissionCheck, which `evidence record` cannot set).
  const check = state.evidence.findLast(e => e.kind === 'artifact-check' && e.submissionCheck);
  if (check) {
    basis.push(check.id);
    if (!check.submissionCheck.ok) { blocked = true; reasons.push(`latest submission check ${check.id} failed: ${check.summary}`); }
  }
  return { status: blocked ? 'BLOCKED' : warned ? 'PASS WITH WARNINGS' : 'PASS', reasons, basis };
}
