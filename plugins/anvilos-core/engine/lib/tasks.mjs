// Task Orchestration, Dependency Management and Parallel Execution safety.
import { EngineError, refuse } from './errors.mjs';
import { nextId, findRecord } from './ids.mjs';
import { TASK_KINDS } from './schema.mjs';
import { globsOverlap, matchesAny, normalizeGlob } from './paths.mjs';
import { verificationStatus } from './verification.mjs';
import { autoAdvance } from './phases.mjs';
import { clockPhase } from './challenge.mjs';

const EDITABLE = ['title', 'purpose', 'description', 'inputs', 'dependsOn', 'owner', 'kind', 'ownedPaths', 'isolation', 'requirements', 'expectedOutput', 'acceptance', 'verification'];
const NO_COMMAND_KINDS = ['analysis', 'design', 'docs', 'review'];
const WRITER_KINDS = ['implementation', 'test', 'docs'];
const strArr = (v) => Array.isArray(v) && v.every(x => typeof x === 'string');

function checkFields(state, t) {
  if (!t.title || typeof t.title !== 'string') throw new EngineError('USAGE', 'task.title is required', 1);
  if (!t.owner || typeof t.owner !== 'string') throw new EngineError('USAGE', 'task.owner is required (agent qualified name, e.g. anvilos-engineering:backend-engineer)', 1);
  if (!TASK_KINDS.includes(t.kind)) throw new EngineError('USAGE', `task.kind must be one of ${TASK_KINDS.join(', ')}`, 1);
  if (!strArr(t.acceptance) || !t.acceptance.length) throw new EngineError('USAGE', 'task.acceptance must be a non-empty array of strings', 1);
  if (!strArr(t.verification)) throw new EngineError('USAGE', 'task.verification must be an array of command strings', 1);
  if (!t.verification.length && !NO_COMMAND_KINDS.includes(t.kind)) throw new EngineError('USAGE', `task.verification must list at least one command for kind '${t.kind}'`, 1);
  for (const k of ['dependsOn', 'ownedPaths', 'requirements', 'inputs']) if (!strArr(t[k])) throw new EngineError('USAGE', `task.${k} must be an array of strings`, 1);
  if (!['none', 'worktree'].includes(t.isolation)) throw new EngineError('USAGE', "task.isolation must be 'none' or 'worktree'", 1);
  for (const r of t.requirements) if (!state.requirements.some(x => x.id === r)) throw new EngineError('NOT_FOUND', `requirement '${r}' not found`, 1);
}

export function addTask(state, input, ctx) {
  const t = {
    id: nextId(state.tasks, 'T'),
    title: input?.title, purpose: input?.purpose ?? '', description: input?.description ?? '',
    inputs: input?.inputs ?? [], dependsOn: input?.dependsOn ?? [], owner: input?.owner, kind: input?.kind,
    ownedPaths: (input?.ownedPaths ?? []).map(normalizeGlob), isolation: input?.isolation ?? 'none',
    requirements: input?.requirements ?? [], expectedOutput: input?.expectedOutput ?? '',
    acceptance: input?.acceptance, verification: input?.verification ?? [],
    status: 'pending', evidence: [], retries: 0, result: null, createdAt: ctx.now(),
  };
  checkFields(state, t);
  state.tasks.push(t);
  state.planVersion += 1;
  return state;
}

export function updateTask(state, id, patch, ctx) {
  const t = findRecord(state.tasks, id, 'task');
  for (const k of Object.keys(patch || {})) if (!EDITABLE.includes(k)) throw new EngineError('USAGE', `task field '${k}' cannot be updated (status changes use start/submit/complete/fail/block)`, 1);
  const locked = ['kind', 'verification', 'ownedPaths'].filter(k => k in (patch || {}));
  if (locked.length && t.startedAt) throw refuse('RULE_TASK', `task ${id} has already started; its ${locked.join(', ')} cannot change. Cancel it (\`task cancel ${id} --reason …\`) and add a re-planned task instead`);
  const next = { ...t, ...patch };
  if (patch.ownedPaths) next.ownedPaths = patch.ownedPaths.map(normalizeGlob);
  checkFields(state, next);
  Object.assign(t, next, { updatedAt: ctx.now() });
  state.planVersion += 1;
  return state;
}

export function validateGraph(state) {
  const ids = new Set(state.tasks.map(t => t.id));
  const missing = [];
  for (const t of state.tasks) for (const d of t.dependsOn) if (!ids.has(d)) missing.push({ task: t.id, dep: d });
  const cycles = [];
  const color = new Map();
  const stack = [];
  const byId = new Map(state.tasks.map(t => [t.id, t]));
  const visit = (id) => {
    color.set(id, 1); stack.push(id);
    for (const d of byId.get(id)?.dependsOn || []) {
      if (!byId.has(d)) continue;
      if (color.get(d) === 1) cycles.push(stack.slice(stack.indexOf(d)));
      else if (!color.get(d)) visit(d);
    }
    stack.pop(); color.set(id, 2);
  };
  for (const t of state.tasks) if (!color.get(t.id)) visit(t.id);
  return { cycles, missing };
}

const done = (state, id) => state.tasks.find(t => t.id === id)?.status === 'done';

export function readyTasks(state) {
  return state.tasks.filter(t => t.status === 'pending' && t.dependsOn.every(d => done(state, d)));
}

/** Topological levels of non-cancelled tasks (tasks in cycles or with missing deps are omitted). */
export function batches(state) {
  const live = state.tasks.filter(t => t.status !== 'cancelled');
  const ids = new Set(live.map(t => t.id));
  const placed = new Set();
  const out = [];
  while (placed.size < live.length) {
    const level = live.filter(t => !placed.has(t.id) && t.dependsOn.every(d => ids.has(d) ? placed.has(d) : state.tasks.some(x => x.id === d && x.status === 'cancelled'))).map(t => t.id).sort();
    if (!level.length) break;
    level.forEach(id => placed.add(id));
    out.push(level);
  }
  return out;
}

/** Longest dependency chain (by task count) through the batch order. */
export function criticalPath(state) {
  const order = batches(state).flat();
  const byId = new Map(state.tasks.map(t => [t.id, t]));
  const best = new Map();
  for (const id of order) {
    let chain = [];
    for (const d of byId.get(id).dependsOn) { const c = best.get(d); if (c && c.length > chain.length) chain = c; }
    best.set(id, [...chain, id]);
  }
  let longest = [];
  for (const c of best.values()) if (c.length > longest.length) longest = c;
  return longest;
}

export function startTask(state, id, opts, ctx) {
  const t = findRecord(state.tasks, id, 'task');
  if (state.status !== 'in_progress') throw refuse('RULE_TASK', `delivery is ${state.status}; resume it before starting tasks`);
  if (!['pending', 'failed', 'blocked'].includes(t.status)) throw refuse('RULE_TASK', `task ${id} is ${t.status}; only pending, failed or blocked tasks can start`);
  if (state.autonomy === 1 && t.kind !== 'analysis') throw refuse('RULE_TASK', `autonomy level 1 (advisory) allows only analysis tasks; ${id} is ${t.kind}`);
  if (state.autonomy === 2 && ['implementation', 'test', 'release'].includes(t.kind)) throw refuse('RULE_TASK', `autonomy level 2 (planning) does not allow ${t.kind} tasks`);
  const pendingDeps = t.dependsOn.filter(d => !done(state, d));
  if (pendingDeps.length) throw refuse('RULE_TASK', `task ${id} depends on unfinished tasks: ${pendingDeps.join(', ')}`);
  const isolation = opts?.isolation ?? t.isolation;
  if (!['none', 'worktree'].includes(isolation)) throw new EngineError('USAGE', "--isolation must be 'none' or 'worktree'", 1);
  if (WRITER_KINDS.includes(t.kind)) {
    for (const o of state.tasks) {
      if (o.id === id || o.status !== 'in_progress' || !WRITER_KINDS.includes(o.kind)) continue;
      const mine = t.ownedPaths.length ? t.ownedPaths : ['**'], theirs = o.ownedPaths.length ? o.ownedPaths : ['**'];
      if (globsOverlap(mine, theirs) && !(isolation === 'worktree' && o.isolation === 'worktree')) {
        throw refuse('RULE_TASK', `task ${id} owned paths overlap active task ${o.id} (${o.ownedPaths.join(', ')}); run them sequentially or isolate both in worktrees (--isolation worktree)`);
      }
    }
  }
  if (t.kind === 'implementation') {
    const active = state.tasks.filter(o => o.status === 'in_progress' && o.kind === 'implementation').length;
    if (active + 1 > state.budget.limits.parallelWriters) throw refuse('RULE_TASK', `parallel writers limit (${state.budget.limits.parallelWriters}) reached`);
  }
  if (t.status === 'failed') t.retries += 1;
  t.isolation = isolation;
  t.status = 'in_progress';
  if (['implementation', 'test'].includes(t.kind)) autoAdvance(state, '05-planning', '06-implementation', ctx);
  t.startedAt = ctx.now();
  const phase = state.challenge ? clockPhase(state.challenge, ctx.now()).phase : null;
  if (phase === 'secure' || phase === 'submit-now') process.stderr.write(`Anvilos: challenge clock is in the ${phase} phase; securing a checked submission comes before new exploration.
`);
  return state;
}

/** Record an agent result (OUTPUT-CONTRACTS "Agent result"); task moves to review. */
export function submitTask(state, id, result, ctx) {
  const t = findRecord(state.tasks, id, 'task');
  if (t.status !== 'in_progress') throw refuse('RULE_TASK', `task ${id} is ${t.status}; only in-progress tasks can be submitted`);
  if (!result || typeof result !== 'object' || Array.isArray(result)) throw new EngineError('USAGE', 'result must be a JSON object (agent result contract)', 1);
  const filesChanged = (result.filesChanged || []).map(normalizeGlob);
  const outOfScope = t.ownedPaths.length ? filesChanged.filter(f => !matchesAny(f, t.ownedPaths)) : [];
  t.result = { ...result, filesChanged, outOfScope, submittedAt: ctx.now() };
  if (outOfScope.length) state.issues.push(`${id} changed files outside its owned paths: ${outOfScope.join(', ')}`);
  t.status = 'review';
  return state;
}

export function completeTask(state, id, ctx) {
  const t = findRecord(state.tasks, id, 'task');
  if (t.status !== 'review') throw refuse('RULE_TASK', `task ${id} is ${t.status}; submit it for review before completing`);
  if (t.designStale) throw refuse('RULE_DESIGN', `task ${id} builds a screen that changed in the canvas; resolve the change (\`design accept\` after an approved CR, or \`design decline\`)`);
  if (t.verification.length) {
    if (!ctx.projectDir) throw new EngineError('USAGE', 'completing a task needs the project directory to check evidence freshness', 1);
    const v = verificationStatus(ctx.projectDir, state, t);
    if (!v.ok) throw refuse('RULE_EVIDENCE', `task ${id} cannot complete without passing, current evidence: ${v.problems.map(p => `${p.status}: ${p.command}${p.evidence ? ` (${p.evidence})` : ''}`).join('; ')}. Run \`evidence run --task ${id} -- <command>\` after the last change.`);
  }
  t.status = 'done';
  t.completedAt = ctx.now();
  if (state.tasks.every(x => ['done', 'cancelled'].includes(x.status))) state.acceptance.engineering = 'complete';
  return state;
}

export function failTask(state, id, reason, ctx) {
  const t = findRecord(state.tasks, id, 'task');
  if (!['in_progress', 'review'].includes(t.status)) throw refuse('RULE_TASK', `task ${id} is ${t.status}; only in-progress or review tasks can fail`);
  t.status = 'failed';
  t.failure = { reason: reason || 'unspecified', at: ctx.now() };
  return state;
}

export function blockTask(state, id, reason, ctx) {
  const t = findRecord(state.tasks, id, 'task');
  if (['done', 'cancelled'].includes(t.status)) throw refuse('RULE_TASK', `task ${id} is ${t.status}`);
  t.status = 'blocked';
  state.issues.push(`${id} blocked: ${reason}`);
  t.blocked = { reason, at: ctx.now() };
  return state;
}

export function cancelTask(state, id, reason, ctx) {
  const t = findRecord(state.tasks, id, 'task');
  if (t.status === 'done') throw refuse('RULE_TASK', `task ${id} is done and cannot be cancelled`);
  t.status = 'cancelled';
  t.cancelled = { reason, at: ctx.now() };
  state.planVersion += 1;
  return state;
}
