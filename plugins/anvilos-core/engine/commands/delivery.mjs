// delivery: init, list, use, status, pause, resume, cancel, complete
import path from 'node:path';
import { EngineError, refuse } from '../lib/errors.mjs';
import * as store from '../lib/store.mjs';
import { SIZES, RISKS } from '../lib/schema.mjs';
import { classify } from '../lib/classify.mjs';
import { completeDelivery } from '../lib/quality.mjs';
import { status as statusView, briefStatus } from '../lib/report.mjs';
import { requireArg, requireFlag, optFlag, csvFlag, mutate, loadDelivery, print, resolveDeliveryId } from './_shared.mjs';

function projectIdFor(ctx) {
  const cfgId = ctx.config.projectId;
  if (cfgId) return cfgId;
  return path.basename(ctx.projectDir).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[^a-z0-9]+/, '') || 'project';
}

/** Classification input from flags (validated by enum). */
export function classificationFromFlags(ctx) {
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

function init(args, ctx) {
  const id = requireArg(args, 0, 'delivery-id');
  if (store.exists(ctx.projectDir, id)) throw refuse('EXISTS', `delivery '${id}' already exists`);
  const classification = classificationFromFlags(ctx);
  const plan = classify(classification, ctx.config);
  const b = ctx.config.budgets;
  const state = store.newDelivery({
    id,
    title: optFlag(ctx, 'title', id),
    request: optFlag(ctx, 'request', optFlag(ctx, 'title', id)),
    projectId: projectIdFor(ctx),
    classification,
    ...plan,
    autonomy: autonomyFrom(ctx),
    budgetLimits: { agentDispatches: 40, ...(b[classification.size] || {}), retriesPerTask: b.retriesPerTask, parallelWriters: b.parallelWriters },
  }, ctx);
  store.withLock(ctx.projectDir, id, () => store.save(ctx.projectDir, state, { event: 'delivery.initialized', by: ctx.actor }, ctx));
  store.setActive(ctx.projectDir, id);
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

const ACTIONS = {
  init,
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
