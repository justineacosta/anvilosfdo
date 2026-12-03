// recover: reconcile   ·   checkpoint <label>
import { EngineError } from '../lib/errors.mjs';
import * as store from '../lib/store.mjs';
import { reconcile } from '../lib/recover.mjs';
import { requireArg, mutate, print, resolveDeliveryId } from './_shared.mjs';

export async function runRecover(args, ctx) {
  if (args[0] !== 'reconcile') throw new EngineError('USAGE', `recover: unknown action '${args[0] ?? ''}'. Actions: reconcile`, 1);
  let out;
  mutate(ctx, (state) => { out = reconcile(ctx.projectDir, state, ctx); return { event: 'recover.reconciled', note: `${out.findings.length} finding(s)` }; });
  print(ctx, out, o => o.findings.length
    ? [`${o.findings.length} finding(s); resume from ${o.earliestInvalidPhase ?? 'the current phase'}:`, ...o.findings.map(f => `  - [${f.kind}] ${f.message}`), 'Next actions:', ...o.nextActions.map(a => `  • ${a}`)].join('\n')
    : 'State matches the repository; no reconciliation findings. Continue from the recorded phase.');
  return 0;
}

export async function runCheckpoint(args, ctx) {
  const label = requireArg(args, 0, 'label');
  const id = resolveDeliveryId(ctx);
  const rel = store.withLock(ctx.projectDir, id, () => store.checkpoint(ctx.projectDir, id, label, ctx));
  print(ctx, { checkpoint: rel }, `Checkpoint written: ${rel}`);
  return 0;
}

export default runRecover;
