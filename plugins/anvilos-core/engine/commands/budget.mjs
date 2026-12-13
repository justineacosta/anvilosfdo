// budget: dispatch, estimate, show
import { EngineError, refuse } from '../lib/errors.mjs';
import { recordDispatch, recordEstimate, recordMetered, checkLimits, pauseForBudget } from '../lib/budget.mjs';
import { meter, transcriptsDir, parseDuration } from '../lib/meter.mjs';
import * as store from '../lib/store.mjs';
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
  if (action === 'meter') return doMeter(ctx);
  throw new EngineError('USAGE', `budget: unknown action '${action ?? ''}'. Actions: dispatch, estimate, meter, show`, 1);
}

function parseWhen(v, flag, ctx) {
  if (v === null) return null;
  const d = parseDuration(v);
  const t = d !== null ? new Date(new Date(ctx.now()).getTime() - d) : new Date(v);
  if (Number.isNaN(t.getTime())) throw new EngineError('USAGE', `--${flag} must be an ISO time or a duration such as 24h, 7d or 90m`, 1);
  return t;
}

const k = (n) => n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n);
function human(m) {
  const t = m.total;
  const L = [`Metered from ${m.filesScanned} transcript file(s) in ${m.dir}`, `Window: ${m.window.session ? `session ${m.window.session}` : `${m.window.since ?? 'beginning'} → ${m.window.until ?? 'now'}`}`,
    `Total: ${t.requests} requests, ${k(t.tokens)} tokens (input ${k(t.input)}, output ${k(t.output)}, cache write ${k(t.cacheWrite5m + t.cacheWrite1h)}, cache read ${k(t.cacheRead)}); cache hit rate ${(t.cacheHitRate * 100).toFixed(1)}%`,
    `Cost: $${t.costUsd.toFixed(4)} API list-price equivalent (prices as of ${m.pricesAsOf}; subscription plans are not billed per token)${m.costComplete ? '' : `; not priced: ${m.unpriced.join(', ')}`}`, '', 'By model:'];
  for (const [name, v] of Object.entries(m.byModel).sort((a, b) => b[1].costUsd - a[1].costUsd)) L.push(`  ${name}: ${v.requests} req, ${k(v.tokens)} tokens, $${v.costUsd.toFixed(4)}, cache hit ${(v.cacheHitRate * 100).toFixed(1)}%`);
  L.push('', 'By agent:');
  for (const [name, v] of Object.entries(m.byAgent).sort((a, b) => b[1].costUsd - a[1].costUsd)) L.push(`  ${name}: ${v.requests} req, ${k(v.tokens)} tokens, $${v.costUsd.toFixed(4)}`);
  if (m.recorded) L.push('', `Recorded in delivery ${m.recorded}.`);
  return L.join('\n');
}

// budget meter [--since <iso|24h>] [--until <iso>] [--session <id>] [--dir <transcripts dir>] [--record]
function doMeter(ctx) {
  const dir = optFlag(ctx, 'dir') || transcriptsDir(ctx.projectDir);
  const session = optFlag(ctx, 'session');
  let since = parseWhen(optFlag(ctx, 'since'), 'since', ctx);
  const until = parseWhen(optFlag(ctx, 'until'), 'until', ctx);
  const activeId = typeof ctx.flags.delivery === 'string' ? ctx.flags.delivery : store.getActive(ctx.projectDir);
  // Default window: the active delivery's lifetime, else the last 24 hours.
  if (!since && !session) {
    if (activeId && store.exists(ctx.projectDir, activeId)) since = new Date(store.load(ctx.projectDir, activeId).createdAt);
    else since = new Date(new Date(ctx.now()).getTime() - 86400e3);
  }
  const m = meter({ dir, since, until, session });
  if (ctx.flags.record === true) {
    const s = mutate(ctx, (state) => { recordMetered(state, m, ctx); return { event: 'budget.metered', note: `${m.total.tokens} tokens, $${m.total.costUsd}` }; });
    m.recorded = s.deliveryId;
    const c = checkLimits(s);
    if (c.breached) process.stderr.write(`Anvilos: budget limit exceeded by metered usage (${c.reasons.join('; ')}). Tell the user before dispatching more agents.\n`);
  }
  print(ctx, m, human);
  return 0;
}
