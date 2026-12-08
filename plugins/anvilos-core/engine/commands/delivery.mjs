// delivery: init, list, use, status, pause, resume, cancel, complete
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { EngineError, refuse } from '../lib/errors.mjs';
import * as store from '../lib/store.mjs';
import { SIZES, RISKS } from '../lib/schema.mjs';
import { classify } from '../lib/classify.mjs';
import { completeDelivery } from '../lib/quality.mjs';
import { setPhase } from '../lib/phases.mjs';
import { status as statusView, briefStatus } from '../lib/report.mjs';
import { requireArg, requireFlag, optFlag, csvFlag, mutate, loadDelivery, print, resolveDeliveryId } from './_shared.mjs';

function projectIdFor(ctx) {
  const cfgId = ctx.config.projectId;
  if (cfgId) return cfgId;
  return path.basename(ctx.projectDir).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[^a-z0-9]+/, '') || 'project';
}

/** Challenge deliveries (fixed size, settings, clock) are only created by `challenge start`. */
function rejectChallengeType(ctx) {
  if (ctx.flags.type === 'challenge') throw new EngineError('USAGE', "type 'challenge' is created with `challenge start \"<title>\" --deadline … --kind …`, not through delivery init, classify or import-workflow", 1);
}

/** Classification input from flags (validated by enum). */
export function classificationFromFlags(ctx) {
  rejectChallengeType(ctx);
  const type = requireFlag(ctx, 'type', 'e.g. bug-fix, feature, saas');
  const size = requireFlag(ctx, 'size', SIZES.join('|'));
  const risk = optFlag(ctx, 'risk', 'medium');
  if (!SIZES.includes(size)) throw new EngineError('BAD_CLASSIFICATION', `--size must be one of ${SIZES.join(', ')}`, 1);
  if (!RISKS.includes(risk)) throw new EngineError('BAD_CLASSIFICATION', `--risk must be one of ${RISKS.join(', ')}`, 1);
  return { type, size, risk, greenfield: ctx.flags.greenfield === true, layers: csvFlag(ctx, 'layers') };
}

function autonomyFrom(ctx) {
  const raw = optFlag(ctx, 'autonomy');
  const a = raw === null ? ctx.config.autonomy : Number(raw);
  if (a === 5) throw new EngineError('BAD_AUTONOMY', 'Level 5 is not implemented (roadmap P4)', 1);
  if (!Number.isInteger(a) || a < 1 || a > 4) throw new EngineError('BAD_AUTONOMY', '--autonomy must be 1–4', 1);
  return a;
}

function summary(s) {
  return { deliveryId: s.deliveryId, title: s.title, status: s.status, path: s.path, phase: s.phase, classification: s.classification, gates: s.gates, autonomy: s.autonomy, updatedAt: s.updatedAt };
}

/** Create, save and activate a new delivery. `configure(state)` may add type-specific fields (and throw to refuse) before the first save. */
export function createDelivery(ctx, { id, title, request, classification, configure }) {
  if (store.exists(ctx.projectDir, id)) throw refuse('EXISTS', `delivery '${id}' already exists`);
  const plan = classify(classification, ctx.config);
  const b = ctx.config.budgets;
  const state = store.newDelivery({
    id,
    title,
    request,
    projectId: projectIdFor(ctx),
    classification,
    ...plan,
    autonomy: autonomyFrom(ctx),
    budgetLimits: { agentDispatches: 40, ...(b[classification.size] || {}), retriesPerTask: b.retriesPerTask, parallelWriters: b.parallelWriters },
  }, ctx);
  if (configure) configure(state);
  store.withLock(ctx.projectDir, id, () => {
    if (store.exists(ctx.projectDir, id)) throw refuse('EXISTS', `delivery '${id}' already exists`);
    store.save(ctx.projectDir, state, { event: 'delivery.initialized', by: ctx.actor }, ctx);
  });
  store.setActive(ctx.projectDir, id);
  return state;
}

function init(args, ctx) {
  const id = requireArg(args, 0, 'delivery-id');
  if (store.exists(ctx.projectDir, id)) throw refuse('EXISTS', `delivery '${id}' already exists`);
  const classification = classificationFromFlags(ctx);
  const state = createDelivery(ctx, { id, title: optFlag(ctx, 'title', id), request: optFlag(ctx, 'request', optFlag(ctx, 'title', id)), classification });
  print(ctx, summary(state), s => `Delivery ${s.deliveryId} created (${s.path}, ${s.classification.size}); gates: ${s.gates.join(', ')}; active.`);
  return 0;
}

function classifyPreview(_args, ctx) {
  const classification = classificationFromFlags(ctx);
  const plan = classify(classification, ctx.config);
  print(ctx, { classification, ...plan }, x => `path: ${x.path}
phases: ${x.phases.join(' → ')}
gates: ${x.gates.join(', ')}
required questions: ${x.contractDepth.required.join(', ')}${x.playbook ? `
playbook: ${x.playbook}` : ''}`);
  return 0;
}

function list(_args, ctx) {
  const active = store.getActive(ctx.projectDir);
  const items = store.listDeliveries(ctx.projectDir).map(d => ({ ...d, active: d.id === active }));
  print(ctx, items, xs => xs.length ? xs.map(d => `${d.active ? '*' : ' '} ${d.id}  ${d.status}  ${d.phase ?? ''}  ${d.title}`).join('\n') : 'No deliveries.');
  return 0;
}

function use(args, ctx) {
  const id = requireArg(args, 0, 'delivery-id');
  if (!store.exists(ctx.projectDir, id)) throw new EngineError('NOT_FOUND', `delivery '${id}' not found`, 1);
  store.setActive(ctx.projectDir, id);
  print(ctx, { active: id }, `Active delivery: ${id}`);
  return 0;
}

function transition(ctx, { from, to, event, needReason }) {
  const reason = needReason ? requireFlag(ctx, 'reason') : optFlag(ctx, 'reason');
  const id = resolveDeliveryId(ctx);
  const s = mutate(ctx, (state) => {
    if (!from.includes(state.status)) throw refuse('RULE_STATUS', `cannot ${event} a delivery whose status is '${state.status}'`);
    state.status = to;
    if (to === 'paused' && reason) state.issues.push(`Paused: ${reason}`);
    return { event: `delivery.${event}`, note: reason || undefined };
  }, id);
  print(ctx, summary(s), x => `Delivery ${x.deliveryId}: ${x.status}`);
  return 0;
}

export function status(_args, ctx) {
  const s = loadDelivery(ctx);
  if (ctx.flags.brief === true && !ctx.json) { process.stdout.write(briefStatus(s, ctx) + '\n'); return 0; }
  print(ctx, statusView(s, ctx), () => briefStatus(s, ctx));
  return 0;
}

const V1_PHASE_MAP = { discovery: '01-discovery', requirements: '02-requirements', architecture: '03-architecture', design: '04-design', plan: '05-planning', implementation: '06-implementation', verification: '07-qa', release: '09-release', handoff: '10-handoff' };

/** Convert a v0.1.0 workflow record into a v2 delivery. The original file is never modified. */
function importWorkflow(args, ctx) {
  const v1id = requireArg(args, 0, 'v1-workflow-id');
  rejectChallengeType(ctx);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(v1id)) throw new EngineError('BAD_ID', `invalid v1 workflow id ${JSON.stringify(v1id)}`, 1);
  const file = path.join(ctx.projectDir, '.anvilos', 'state', 'workflows', `${v1id}.json`);
  let v1;
  try { v1 = JSON.parse(readFileSync(file, 'utf8')); } catch { throw new EngineError('NOT_FOUND', `v1 workflow not found or unreadable: ${file}`, 1); }
  if (v1.schemaVersion !== 1 || !Array.isArray(v1.phases)) throw new EngineError('BAD_STATE', `${file} is not a schema v1 workflow record`, 1);
  const id = optFlag(ctx, 'as', v1id);
  if (!/^[a-z0-9][a-z0-9._-]{0,79}$/.test(id)) throw new EngineError('BAD_ID', `'${id}' is not a valid delivery id (lowercase); pass --as <id>`, 1);
  if (store.exists(ctx.projectDir, id)) throw refuse('EXISTS', `delivery '${id}' already exists`);
  const classification = classificationFromFlags(ctx);
  const plan = classify(classification, ctx.config);
  const b = ctx.config.budgets;
  const state = store.newDelivery({ id, title: v1.title || id, request: optFlag(ctx, 'request', v1.title || id), projectId: projectIdFor(ctx), classification, ...plan, autonomy: autonomyFrom(ctx), budgetLimits: { agentDispatches: 40, ...(b[classification.size] || {}), retriesPerTask: b.retriesPerTask, parallelWriters: b.parallelWriters } }, ctx);
  let n = 0;
  const decide = (text) => state.decisions.push({ id: `DEC-${String(++n).padStart(3, '0')}`, context: `imported from v1 workflow ${v1id}`, decision: String(typeof text === 'string' ? text : JSON.stringify(text)), alternatives: [], consequences: '', approver: null, at: ctx.now() });
  for (const d of v1.decisions || []) decide(d);
  for (const p of v1.phases) {
    const target = V1_PHASE_MAP[p.id];
    const phase = target && state.phases.find(x => x.id === target);
    if (phase && ['completed', 'skipped', 'blocked', 'in_progress'].includes(p.status)) phase.status = p.status === 'in_progress' ? 'in_progress' : p.status;
    else if (!phase) decide(`v1 phase '${p.id}' (${p.status}) has no matching phase in path ${plan.path}`);
    for (const ev of p.evidence || []) state.assumptions.push(`Imported, unverified v1 evidence for '${p.id}': ${ev}`);
    if (p.approvedBy === 'user-confirmed') state.issues.push(`v1 phase '${p.id}' was marked approved; re-confirm with the user and record it with \`approve\` (v1 markers are not imported as approvals)`);
  }
  for (const a of v1.assumptions || []) state.assumptions.push(typeof a === 'string' ? a : JSON.stringify(a));
  for (const bl of v1.blockers || []) state.issues.push(`Imported v1 blocker: ${bl}`);
  if (v1.nextAction) state.nextActions.push(`From v1: ${v1.nextAction}`);
  const current = state.phases.find(p => p.status === 'in_progress') || state.phases.find(p => p.status === 'pending');
  if (current) state.phase = current.id;
  state.nextActions.unshift('Reconcile imported state with the repository (`recover reconcile`) and re-answer the contract questions before relying on it.');
  store.withLock(ctx.projectDir, id, () => {
    if (store.exists(ctx.projectDir, id)) throw refuse('EXISTS', `delivery '${id}' already exists`);
    store.save(ctx.projectDir, state, { event: 'delivery.imported', ref: v1id, by: ctx.actor }, ctx);
  });
  store.setActive(ctx.projectDir, id);
  print(ctx, summary(state), s => `Imported v1 workflow ${v1id} as delivery ${s.deliveryId} (original left untouched); active.`);
  return 0;
}

const ACTIONS = {
  init,
  'import-workflow': importWorkflow,
  phase: (a, c) => {
    const id = requireArg(a, 0, 'phase-id');
    const status = requireFlag(c, 'status', 'pending|in_progress|completed|blocked|skipped');
    const s = mutate(c, (state) => { setPhase(state, id, status, optFlag(c, 'reason'), c); return { event: 'phase.updated', ref: id, note: optFlag(c, 'reason') || undefined }; });
    print(c, { phase: s.phase, phases: s.phases }, o => o.phases.map(p => `${p.id === o.phase ? '>' : ' '} ${p.id.padEnd(18)} ${p.status}${p.skipReason ? ` — ${p.skipReason}` : ''}`).join('\n'));
    return 0;
  },
  phases: (a, c) => {
    const s = loadDelivery(c);
    print(c, { phase: s.phase, phases: s.phases }, o => o.phases.map(p => `${p.id === o.phase ? '>' : ' '} ${p.id.padEnd(18)} ${p.status}${p.skipReason ? ` — ${p.skipReason}` : ''}`).join('\n'));
    return 0;
  },
  classify: classifyPreview,
  list,
  use,
  status,
  pause: (a, c) => transition(c, { from: ['in_progress', 'blocked'], to: 'paused', event: 'paused', needReason: true }),
  resume: (a, c) => transition(c, { from: ['paused', 'blocked'], to: 'in_progress', event: 'resumed', needReason: false }),
  cancel: (a, c) => transition(c, { from: ['in_progress', 'paused', 'blocked'], to: 'cancelled', event: 'cancelled', needReason: true }),
  complete: (a, c) => {
    const s = mutate(c, (state) => { completeDelivery(state, { deferRetroReason: optFlag(c, 'defer-retro') }, c); return { event: 'delivery.completed' }; });
    print(c, summary(s), x => `Delivery ${x.deliveryId}: completed (engineering complete; production release and client acceptance are separate).`);
    return 0;
  },
};

export default async function run(args, ctx) {
  const action = args[0];
  const fn = ACTIONS[action];
  if (!fn) throw new EngineError('USAGE', `delivery: unknown action '${action ?? ''}'. Actions: ${Object.keys(ACTIONS).join(', ')}`, 1);
  return fn(args.slice(1), ctx);
}
