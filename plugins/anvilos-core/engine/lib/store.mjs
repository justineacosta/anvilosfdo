// State Management: the only module that reads or writes .anvilos/ files.
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync, readdirSync, openSync, closeSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { EngineError } from './errors.mjs';
import { assertDeliveryId } from './ids.mjs';
import { validateDelivery, validateConfig, QUESTION_IDS } from './schema.mjs';
import { gitHead } from './git.mjs';

const LOCK_STALE_MS = 10 * 60 * 1000;

export function defaultConfig() {
  return {
    profile: 'balanced',
    autonomy: 3,
    gates: { bySize: { small: ['scope', 'release'], standard: ['scope', 'implementation', 'release'], large: ['scope', 'architecture', 'design', 'implementation', 'release'] } },
    budgets: { small: { agentDispatches: 15 }, standard: { agentDispatches: 40 }, large: { agentDispatches: 120 }, retriesPerTask: 3, parallelWriters: 3 },
    quality: { requireAccessibilityReviewForUiChanges: true },
    sensitiveOperations: { extraPatterns: [] },
    capabilityPreference: ['installed', 'bundled', 'project'],
    projectId: null,
  };
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function deepMerge(base, over) {
  const out = { ...base };
  for (const [k, v] of Object.entries(over || {})) out[k] = isObj(v) && isObj(base[k]) ? deepMerge(base[k], v) : v;
  return out;
}

export function anvilosRoot(projectDir) { return path.join(projectDir, '.anvilos'); }

export function paths(projectDir, id) {
  assertDeliveryId(id);
  const dir = path.join(anvilosRoot(projectDir), 'deliveries', id);
  return {
    root: anvilosRoot(projectDir), dir,
    file: path.join(dir, 'delivery.json'),
    reports: path.join(dir, 'reports'),
    evidence: path.join(dir, 'evidence'),
    checkpoints: path.join(dir, 'checkpoints'),
    lock: path.join(dir, '.lock'),
  };
}

export function exists(projectDir, id) { return existsSync(paths(projectDir, id).file); }

export function load(projectDir, id) {
  const p = paths(projectDir, id);
  if (!existsSync(p.file)) throw new EngineError('NOT_FOUND', `delivery '${id}' not found at ${p.file}`, 1);
  let state;
  try { state = JSON.parse(readFileSync(p.file, 'utf8')); }
  catch { throw new EngineError('BAD_STATE', `delivery state is not valid JSON: ${p.file}. The file was left untouched; inspect it manually.`, 1); }
  if (state && (state.schemaVersion === 1 || state.workflowId)) {
    throw new EngineError('BAD_STATE', `${p.file} is a schema v1 workflow record. Convert it with \`delivery import-workflow\`; the original is never modified.`, 1);
  }
  const errors = validateDelivery(state);
  if (errors.length) throw new EngineError('BAD_STATE', `delivery state failed validation (${p.file}): ${errors.slice(0, 5).join('; ')}. The file was left untouched.`, 1);
  return state;
}

function atomicWrite(file, text) {
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, text, { encoding: 'utf8', flag: 'wx' });
  renameSync(tmp, file);
}

/** Validate and atomically write state, appending one history entry. */
export function save(projectDir, state, event, ctx) {
  const now = ctx?.now ? ctx.now() : new Date().toISOString();
  state.updatedAt = now;
  state.history.push({ at: now, event: event.event, ref: event.ref ?? null, by: event.by ?? ctx?.actor ?? 'orchestrator', ...(event.note ? { note: event.note } : {}) });
  const errors = validateDelivery(state);
  if (errors.length) throw new EngineError('BAD_STATE', `refusing to save invalid delivery state: ${errors.slice(0, 5).join('; ')}`, 1);
  const p = paths(projectDir, state.deliveryId);
  for (const d of [p.dir, p.reports, p.evidence, p.checkpoints]) mkdirSync(d, { recursive: true });
  const gi = path.join(p.dir, '.gitignore');
  if (!existsSync(gi)) writeFileSync(gi, 'canvas.html\n');
  atomicWrite(p.file, JSON.stringify(state, null, 2) + '\n');
  return state;
}

function release(lock) { try { unlinkSync(lock); } catch { /* already gone */ } }

/** Run fn while holding the delivery's lock file. Supports sync and async fn. */
export function withLock(projectDir, id, fn) {
  const p = paths(projectDir, id);
  mkdirSync(p.dir, { recursive: true });
  for (let attempt = 0; ; attempt++) {
    try {
      const fd = openSync(p.lock, 'wx');
      writeFileSync(fd, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }));
      closeSync(fd);
      break;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      let info = null;
      try { info = JSON.parse(readFileSync(p.lock, 'utf8')); } catch { /* unreadable lock counts as stale */ }
      const age = info?.at ? Date.now() - Date.parse(info.at) : Infinity;
      if (attempt === 0 && !(age < LOCK_STALE_MS)) { release(p.lock); continue; }
      throw new EngineError('LOCKED', `delivery is locked by pid ${info?.pid ?? '?'} since ${info?.at ?? 'unknown'}; retry shortly`, 1);
    }
  }
  let result;
  try { result = fn(); }
  catch (e) { release(p.lock); throw e; }
  if (result && typeof result.then === 'function') return result.finally(() => release(p.lock));
  release(p.lock);
  return result;
}

/** Snapshot state into checkpoints/NNN-<label>.json. Returns the path relative to the delivery dir. */
export function checkpoint(projectDir, id, label, ctx) {
  const state = load(projectDir, id);
  const p = paths(projectDir, id);
  mkdirSync(p.checkpoints, { recursive: true });
  const n = readdirSync(p.checkpoints).filter(f => /^\d{3,}-.*\.json$/.test(f)).length + 1;
  const slug = String(label || 'checkpoint').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'checkpoint';
  const rel = `checkpoints/${String(n).padStart(3, '0')}-${slug}.json`;
  const at = ctx?.now ? ctx.now() : new Date().toISOString();
  atomicWrite(path.join(p.dir, rel), JSON.stringify({ label, at, gitHead: gitHead(projectDir), state }, null, 2) + '\n');
  return rel;
}

export function getActive(projectDir) {
  const f = path.join(anvilosRoot(projectDir), 'active');
  if (!existsSync(f)) return null;
  const id = readFileSync(f, 'utf8').trim();
  try { return assertDeliveryId(id); } catch { return null; }
}

export function setActive(projectDir, id) {
  assertDeliveryId(id);
  atomicWrite(path.join(anvilosRoot(projectDir), 'active'), `${id}\n`);
}

export function loadConfig(projectDir) {
  const f = path.join(anvilosRoot(projectDir), 'config.json');
  if (!existsSync(f)) return defaultConfig();
  let cfg;
  try { cfg = JSON.parse(readFileSync(f, 'utf8')); }
  catch { throw new EngineError('BAD_CONFIG', `config is not valid JSON: ${f}`, 1); }
  const errors = validateConfig(cfg);
  if (errors.length) throw new EngineError('BAD_CONFIG', `invalid config (${f}): ${errors.join('; ')}`, 1);
  return deepMerge(defaultConfig(), cfg);
}

export function listDeliveries(projectDir) {
  const dir = path.join(anvilosRoot(projectDir), 'deliveries');
  if (!existsSync(dir)) return [];
  const out = [];
  for (const id of readdirSync(dir)) {
    try {
      const s = JSON.parse(readFileSync(path.join(dir, id, 'delivery.json'), 'utf8'));
      out.push({ id: s.deliveryId, title: s.title, status: s.status, phase: s.phase, updatedAt: s.updatedAt });
    } catch { /* skip unreadable */ }
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

/** Build a new delivery state object (schema v2). Not saved. */
export function newDelivery(input, ctx) {
  const now = ctx.now();
  const contract = {};
  for (const q of QUESTION_IDS) contract[q] = { status: 'unanswered' };
  const phases = (input.phases || []).map((id, i) => ({ id, status: i === 0 ? 'in_progress' : 'pending', skipReason: null }));
  return {
    schemaVersion: 2,
    deliveryId: assertDeliveryId(input.id),
    projectId: input.projectId ?? null,
    title: input.title || input.id,
    request: input.request || input.title || input.id,
    classification: input.classification,
    path: input.path,
    autonomy: input.autonomy ?? 3,
    status: 'in_progress',
    phase: phases[0]?.id ?? null,
    phases,
    gates: [...(input.gates || [])],
    contractDepth: input.contractDepth,
    contract,
    scope: { currentVersion: 1, baselines: [] },
    requirements: [],
    changeRequests: [],
    tasks: [],
    planVersion: 0,
    approvals: [],
    risks: [],
    noMaterialRisks: null,
    evidence: [],
    artifacts: [],
    quality: { gates: {} },
    budget: { limits: { ...input.budgetLimits }, used: { agentDispatches: 0, estimatedTokens: 0, estimatedCostUsd: 0 } },
    decisions: [],
    assumptions: [],
    acceptance: { engineering: 'pending', internalQuality: 'pending', releaseReadiness: 'NOT READY', client: 'pending' },
    issues: [],
    nextActions: [],
    playbook: input.playbook ?? null,
    nativeWorkflow: input.nativeWorkflow ?? null,
    createdAt: now,
    updatedAt: now,
    history: [{ at: now, event: 'created', ref: null, by: ctx.actor || 'orchestrator' }],
  };
}

/** Write a file inside the delivery directory (reports, logs, canvas). Returns relative path. */
export function writeDeliveryFile(projectDir, id, rel, content) {
  const p = paths(projectDir, id);
  const target = path.resolve(p.dir, rel);
  if (!target.startsWith(p.dir + path.sep)) throw new EngineError('BAD_PATH', `path escapes delivery directory: ${rel}`, 1);
  atomicWrite(target, content);
  return path.relative(p.dir, target).split(path.sep).join('/');
}

export function readDeliveryFile(projectDir, id, rel) {
  const p = paths(projectDir, id);
  const target = path.resolve(p.dir, rel);
  if (!target.startsWith(p.dir + path.sep)) throw new EngineError('BAD_PATH', `path escapes delivery directory: ${rel}`, 1);
  return existsSync(target) ? readFileSync(target, 'utf8') : null;
}


/** Read a JSON file directly under .anvilos/ (e.g. project.json). Returns null when absent or unreadable. */
export function readAnvilosJson(projectDir, rel) {
  const f = path.join(anvilosRoot(projectDir), rel);
  if (!existsSync(f)) return null;
  try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; }
}

/** Atomically write a JSON file directly under .anvilos/. */
export function writeAnvilosJson(projectDir, rel, obj) {
  const root = anvilosRoot(projectDir);
  const f = path.resolve(root, rel);
  if (!f.startsWith(root + path.sep)) throw new EngineError('BAD_PATH', `path escapes .anvilos: ${rel}`, 1);
  atomicWrite(f, JSON.stringify(obj, null, 2) + '\n');
  return f;
}
