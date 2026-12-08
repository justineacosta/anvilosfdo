// challenge: start, deadline, status
import { EngineError } from '../lib/errors.mjs';
import { parseDeadline, clockPhase, startChallenge, moveDeadline } from '../lib/challenge.mjs';
import { createDelivery } from './delivery.mjs';
import { requireArg, requireFlag, optFlag, csvFlag, mutate, loadDelivery, print } from './_shared.mjs';

function slug(title) {
  const s = title.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[^a-z0-9]+/, '').slice(0, 80).replace(/[^a-z0-9]+$/, '');
  return s || 'challenge';
}

function clockView(c, now) {
  const clock = clockPhase(c, now);
  return { ...clock, deadlinePassed: clock.phase === 'over' };
}

function fmtLeft(ms) {
  const abs = Math.abs(ms);
  const h = Math.floor(abs / 3600000), m = Math.floor((abs % 3600000) / 60000);
  return `${ms < 0 ? '-' : ''}${h}h ${String(m).padStart(2, '0')}m`;
}

function start(args, ctx) {
  const title = requireArg(args, 0, 'title');
  const deadline = parseDeadline(requireFlag(ctx, 'deadline', 'ISO time, +<n>h or +<n>m'), ctx.now());
  const kind = requireFlag(ctx, 'kind', 'prediction|algorithmic|system');
  const id = optFlag(ctx, 'id', slug(title));
  const opts = {
    kind, deadline,
    metric: optFlag(ctx, 'metric'), direction: optFlag(ctx, 'direction'), target: optFlag(ctx, 'target'),
    sample: optFlag(ctx, 'sample'), output: optFlag(ctx, 'output'),
    hidden: csvFlag(ctx, 'hidden'), expected: csvFlag(ctx, 'expected'), testData: csvFlag(ctx, 'test-data'),
  };
  const state = createDelivery(ctx, {
    id, title, request: title,
    classification: { type: 'challenge', size: 'small', risk: 'low', greenfield: false, layers: [] },
    configure: (s) => startChallenge(s, opts, ctx),
  });
  print(ctx, { deliveryId: state.deliveryId, path: state.path, challenge: state.challenge, clock: clockView(state.challenge, ctx.now()) },
    () => `Challenge ${state.deliveryId} started (${kind}); deadline ${state.challenge.deadline} (${fmtLeft(clockView(state.challenge, ctx.now()).msLeft)} left); active.`);
  return 0;
}

function deadline(args, ctx) {
  const value = requireArg(args, 0, 'deadline');
  const s = mutate(ctx, (state) => {
    moveDeadline(state, value, optFlag(ctx, 'statement'), ctx);
    return { event: 'challenge.deadline', note: state.challenge.deadline };
  });
  const view = clockView(s.challenge, ctx.now());
  print(ctx, { deadline: s.challenge.deadline, deadlineHistory: s.challenge.deadlineHistory, clock: view }, () => `Deadline now ${s.challenge.deadline} (${fmtLeft(view.msLeft)} left, phase ${view.phase}).`);
  return 0;
}

function status(_args, ctx) {
  const s = loadDelivery(ctx);
  if (!s.challenge) throw new EngineError('USAGE', `delivery '${s.deliveryId}' is not a challenge`, 1);
  const view = clockView(s.challenge, ctx.now());
  print(ctx, { deliveryId: s.deliveryId, challenge: s.challenge, clock: view },
    () => `Challenge ${s.deliveryId} (${s.challenge.kind}): ${view.phase}, ${fmtLeft(view.msLeft)} left until ${s.challenge.deadline}${view.deadlinePassed ? ' (the deadline has passed)' : ''}.`);
  return 0;
}

const ACTIONS = { start, deadline, status };

export default async function run(args, ctx) {
  const fn = ACTIONS[args[0]];
  if (!fn) throw new EngineError('USAGE', `challenge: unknown action '${args[0] ?? ''}'. Actions: ${Object.keys(ACTIONS).join(', ')}`, 1);
  return fn(args.slice(1), ctx);
}
