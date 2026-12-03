// budget: dispatch, estimate, show
import { EngineError, refuse } from '../lib/errors.mjs';
import { recordDispatch, recordEstimate, checkLimits, pauseForBudget } from '../lib/budget.mjs';
import { requireFlag, optFlag, mutate, loadDelivery, print } from './_shared.mjs';

function guarded(ctx, event, apply) {
  let breach = null;
  const s = mutate(ctx, (state) => {
    if (state.status !== 'in_progress') throw refuse('RULE_BUDGET', `delivery is ${state.status}; nothing may be dispatched until it is resumed`);
    apply(state);
    const c = checkLimits(state);
    if (c.breached) { breach = c.reasons; pauseForBudget(state, c.reasons, ctx); return { event: 'budget.breached', note: c.reasons.join('; ') }; }
    return { event };
  });
  if (breach) {
    process.stderr.write(`Anvilos: budget limit reached (${breach.join('; ')}); delivery paused. Do not dispatch; escalate to the user.\n`);
    return 3;
  }
  print(ctx, s.budget, b => `dispatches ${b.used.agentDispatches}/${b.limits.agentDispatches}`);
  return 0;
}

const num = (ctx, k) => { const v = optFlag(ctx, k); if (v === null) return undefined; const n = Number(v); if (!Number.isFinite(n) || n < 0) throw new EngineError('USAGE', `--${k} must be a non-negative number`, 1); return n; };

export default async function run(args, ctx) {
  const action = args[0];
  if (action === 'dispatch') {
    const agent = requireFlag(ctx, 'agent');
    return guarded(ctx, 'budget.dispatch', (s) => recordDispatch(s, { agent, task: optFlag(ctx, 'task') }, ctx));
  }
  if (action === 'estimate') {
    const tokens = num(ctx, 'tokens'), costUsd = num(ctx, 'cost');
    if (tokens === undefined && costUsd === undefined) throw new EngineError('USAGE', 'estimate needs --tokens and/or --cost', 1);
    return guarded(ctx, 'budget.estimate', (s) => recordEstimate(s, { tokens, costUsd }, ctx));
  }
  if (action === 'show') {
    const s = loadDelivery(ctx);
    print(ctx, { ...s.budget, check: checkLimits(s) }, b => `dispatches ${b.used.agentDispatches}/${b.limits.agentDispatches}; retries per task ≤ ${b.limits.retriesPerTask}; parallel writers ≤ ${b.limits.parallelWriters}${b.check.breached ? `\nBREACHED: ${b.check.reasons.join('; ')}` : ''}`);
    return 0;
  }
  throw new EngineError('USAGE', `budget: unknown action '${action ?? ''}'. Actions: dispatch, estimate, show`, 1);
}
