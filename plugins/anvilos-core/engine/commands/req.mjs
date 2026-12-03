// req: add, list, trace, coverage   ·   cr: add, approve, reject, list
import { EngineError } from '../lib/errors.mjs';
import { addRequirement, addChangeRequest, approveChangeRequest, rejectChangeRequest, trace, coverage } from '../lib/requirements.mjs';
import { isTaskVerified } from '../lib/verification.mjs';
import { requireArg, requireFlag, readJsonInput, mutate, loadDelivery, print } from './_shared.mjs';

export function runReq(args, ctx) {
  const action = args[0];
  if (action === 'add') {
    const input = readJsonInput(ctx, 'input');
    const list = Array.isArray(input) ? input : [input];
    const s = mutate(ctx, (state) => { for (const r of list) addRequirement(state, r, ctx); return { event: 'requirement.added', ref: state.requirements.at(-1).id }; });
    const added = s.requirements.slice(-list.length);
    print(ctx, added, xs => xs.map(r => `Added ${r.id}: ${r.text}`).join('\n'));
    return 0;
  }
  if (action === 'list') {
    const s = loadDelivery(ctx);
    print(ctx, s.requirements, xs => xs.map(r => `${r.id} ${r.status.padEnd(9)} ${r.priority.padEnd(6)} ${r.text}`).join('\n') || 'No requirements.');
    return 0;
  }
  if (action === 'trace') {
    const s = loadDelivery(ctx);
    print(ctx, trace(s, args[1] || null), xs => xs.map(t => `${t.req.id} [${t.status}] tasks: ${t.tasks.join(', ') || '—'}; files: ${t.files.join(', ') || '—'}; evidence: ${t.evidence.join(', ') || '—'}`).join('\n') || 'No requirements.');
    return 0;
  }
  if (action === 'coverage') {
    const s = loadDelivery(ctx);
    const c = coverage(s, { isTaskVerified: (t) => isTaskVerified(ctx.projectDir, s, t) });
    print(ctx, c, x => [`approved ${x.approved}/${x.total}; implemented ${x.implemented}; verified ${x.verified}; blocked ${x.blocked}`, x.untraced.length ? `untraced: ${x.untraced.join(', ')}` : '', x.unverified.length ? `implemented but unverified: ${x.unverified.join(', ')}` : '', x.tasksWithoutRequirement.length ? `tasks without requirement (possible scope creep): ${x.tasksWithoutRequirement.join(', ')}` : ''].filter(Boolean).join('\n'));
    return 0;
  }
  throw new EngineError('USAGE', `req: unknown action '${action ?? ''}'. Actions: add, list, trace, coverage`, 1);
}

export function runCr(args, ctx) {
  const action = args[0];
  if (action === 'add') {
    const input = readJsonInput(ctx, 'input');
    const s = mutate(ctx, (state) => { addChangeRequest(state, input, ctx); return { event: 'cr.added', ref: state.changeRequests.at(-1).id }; });
    print(ctx, s.changeRequests.at(-1), c => `Added ${c.id}: ${c.description} (proposed; needs the user's approval)`);
    return 0;
  }
  if (action === 'approve' || action === 'reject') {
    const id = requireArg(args, 1, 'cr-id');
    const statement = requireFlag(ctx, 'statement', "the user's own words");
    const s = mutate(ctx, (state) => { (action === 'approve' ? approveChangeRequest : rejectChangeRequest)(state, id, statement, ctx); return { event: `cr.${action}d`, ref: id }; });
    const cr = s.changeRequests.find(c => c.id === id);
    print(ctx, { ...cr, scopeVersion: s.scope.currentVersion }, c => `${c.id}: ${c.status}${action === 'approve' ? `; scope version is now ${c.scopeVersion}. Re-approve the scope gate and refresh stale contract answers.` : ''}`);
    return 0;
  }
  if (action === 'list') {
    const s = loadDelivery(ctx);
    print(ctx, s.changeRequests, xs => xs.map(c => `${c.id} ${c.status.padEnd(9)} ${c.description}`).join('\n') || 'No change requests.');
    return 0;
  }
  throw new EngineError('USAGE', `cr: unknown action '${action ?? ''}'. Actions: add, approve, reject, list`, 1);
}

export default async function run(args, ctx) { return runReq(args, ctx); }
