// task: add, update, start, submit, complete, fail, block, cancel, next, plan, list, show
import { EngineError } from '../lib/errors.mjs';
import { findRecord } from '../lib/ids.mjs';
import { addTask, updateTask, startTask, submitTask, completeTask, failTask, blockTask, cancelTask, readyTasks, batches, criticalPath, validateGraph } from '../lib/tasks.mjs';
import { checkLimits, pauseForBudget } from '../lib/budget.mjs';
import { requireArg, requireFlag, optFlag, readJsonInput, mutate, loadDelivery, print } from './_shared.mjs';

const brief = (t) => ({ id: t.id, title: t.title, owner: t.owner, kind: t.kind, status: t.status, dependsOn: t.dependsOn, ownedPaths: t.ownedPaths, isolation: t.isolation });

function simple(event, fn) {
  return (args, ctx) => {
    const id = requireArg(args, 0, 'task-id');
    const s = mutate(ctx, (state) => { fn(state, id, ctx); return { event, ref: id }; });
    const t = s.tasks.find(x => x.id === id);
    print(ctx, t, x => `${x.id}: ${x.status}`);
    return 0;
  };
}

function start(args, ctx) {
  const id = requireArg(args, 0, 'task-id');
  let breach = null;
  const s = mutate(ctx, (state) => {
    const t = findRecord(state.tasks, id, 'task');
    if (t.status === 'failed' && state.status === 'in_progress' && t.retries + 1 > state.budget.limits.retriesPerTask) {
      t.retries += 1;
      breach = checkLimits(state).reasons;
      pauseForBudget(state, breach, ctx);
      return { event: 'budget.breached', ref: id, note: breach.join('; ') };
    }
    startTask(state, id, { isolation: optFlag(ctx, 'isolation') ?? undefined }, ctx);
    return { event: 'task.started', ref: id };
  });
  if (breach) { process.stderr.write(`Anvilos: budget limit reached (${breach.join('; ')}); delivery paused. Escalate to the user before resuming.\n`); return 3; }
  print(ctx, brief(s.tasks.find(x => x.id === id)), x => `${x.id}: in_progress${x.isolation === 'worktree' ? ' (worktree)' : ''}`);
  return 0;
}

function next(_args, ctx) {
  const s = loadDelivery(ctx);
  const out = { ready: readyTasks(s).map(brief), inProgress: s.tasks.filter(t => t.status === 'in_progress').map(brief), review: s.tasks.filter(t => t.status === 'review').map(brief) };
  print(ctx, out, o => [`ready: ${o.ready.map(t => `${t.id} ${t.title}`).join('; ') || 'none'}`, `in progress: ${o.inProgress.map(t => t.id).join(', ') || 'none'}`, `in review: ${o.review.map(t => t.id).join(', ') || 'none'}`].join('\n'));
  return 0;
}

function plan(_args, ctx) {
  const s = loadDelivery(ctx);
  const g = validateGraph(s);
  const out = { batches: batches(s), criticalPath: criticalPath(s), cycles: g.cycles, missing: g.missing, planVersion: s.planVersion };
  print(ctx, out, o => [
    ...o.batches.map((b, i) => `batch ${i + 1}: ${b.join(', ')}`),
    `critical path: ${o.criticalPath.join(' → ') || 'none'}`,
    o.cycles.length ? `CYCLES: ${o.cycles.map(c => c.join(' → ')).join('; ')}` : '',
    o.missing.length ? `MISSING DEPENDENCIES: ${o.missing.map(m => `${m.task}→${m.dep}`).join(', ')}` : '',
  ].filter(Boolean).join('\n'));
  return 0;
}

const ACTIONS = {
  add: (args, ctx) => {
    const input = readJsonInput(ctx, 'input');
    const s = mutate(ctx, (state) => { addTask(state, input, ctx); return { event: 'task.added', ref: state.tasks.at(-1).id }; });
    print(ctx, brief(s.tasks.at(-1)), t => `Added ${t.id}: ${t.title}`);
    return 0;
  },
  update: (args, ctx) => {
    const id = requireArg(args, 0, 'task-id');
    const patch = readJsonInput(ctx, 'input');
    const s = mutate(ctx, (state) => { updateTask(state, id, patch, ctx); return { event: 'task.updated', ref: id }; });
    print(ctx, brief(s.tasks.find(t => t.id === id)), t => `Updated ${t.id}`);
    return 0;
  },
  start,
  submit: (args, ctx) => {
    const id = requireArg(args, 0, 'task-id');
    const result = readJsonInput(ctx, 'result');
    const s = mutate(ctx, (state) => { submitTask(state, id, result, ctx); return { event: 'task.submitted', ref: id }; });
    const t = s.tasks.find(x => x.id === id);
    print(ctx, { ...brief(t), outOfScope: t.result.outOfScope }, x => `${x.id}: review${x.outOfScope.length ? ` — OUT OF SCOPE: ${x.outOfScope.join(', ')}` : ''}`);
    return 0;
  },
  complete: simple('task.completed', (s, id, ctx) => completeTask(s, id, ctx)),
  fail: (args, ctx) => { const reason = requireFlag(ctx, 'reason'); return simple('task.failed', (s, id, c) => failTask(s, id, reason, c))(args, ctx); },
  block: (args, ctx) => { const reason = requireFlag(ctx, 'reason'); return simple('task.blocked', (s, id, c) => blockTask(s, id, reason, c))(args, ctx); },
  cancel: (args, ctx) => { const reason = requireFlag(ctx, 'reason'); return simple('task.cancelled', (s, id, c) => cancelTask(s, id, reason, c))(args, ctx); },
  next,
  plan,
  list: (_a, ctx) => { const s = loadDelivery(ctx); print(ctx, s.tasks.map(brief), xs => xs.map(t => `${t.id} ${t.status.padEnd(11)} ${t.owner}  ${t.title}`).join('\n') || 'No tasks.'); return 0; },
  show: (args, ctx) => { const s = loadDelivery(ctx); print(ctx, findRecord(s.tasks, requireArg(args, 0, 'task-id'), 'task')); return 0; },
};

export default async function run(args, ctx) {
  const fn = ACTIONS[args[0]];
  if (!fn) throw new EngineError('USAGE', `task: unknown action '${args[0] ?? ''}'. Actions: ${Object.keys(ACTIONS).join(', ')}`, 1);
  return fn(args.slice(1), ctx);
}
