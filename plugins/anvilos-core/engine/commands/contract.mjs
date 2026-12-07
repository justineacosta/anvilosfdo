// contract: check, answer
import { EngineError } from '../lib/errors.mjs';
import { QUESTION_IDS } from '../lib/schema.mjs';
import { answer, contractStatus, missing } from '../lib/contract.mjs';
import { requireArg, requireFlag, optFlag, csvFlag, mutate, loadDelivery, print } from './_shared.mjs';

function check(_args, ctx) {
  const s = loadDelivery(ctx);
  const items = contractStatus(s);
  const out = { deliveryId: s.deliveryId, scopeVersion: s.scope.currentVersion, missing: missing(s, QUESTION_IDS), stale: items.filter(i => i.stale).map(i => i.q), questions: items };
  print(ctx, out, o => [
    ...o.questions.map(i => `${i.q} ${i.required ? '*' : ' '} ${i.stale ? 'STALE' : i.status.padEnd(10)} ${i.title}`),
    '',
    o.missing.length ? `Missing required: ${o.missing.join(', ')}` : 'All required questions answered.',
    '(* = required for this delivery size)',
  ].join('\n'));
  return 0;
}

function doAnswer(args, ctx) {
  const q = requireArg(args, 0, 'question');
  const input = { q, status: requireFlag(ctx, 'status', 'draft|answered|n/a'), report: optFlag(ctx, 'report'), summary: optFlag(ctx, 'summary'), reason: optFlag(ctx, 'reason'), evidence: csvFlag(ctx, 'evidence') };
  const s = mutate(ctx, (state) => { answer(state, input, ctx); return { event: 'contract.answered', ref: q }; });
  print(ctx, s.contract[q], a => `${q}: ${a.status}`);
  return 0;
}

export default async function run(args, ctx) {
  const action = args[0];
  if (action === 'check') return check(args.slice(1), ctx);
  if (action === 'answer') return doAnswer(args.slice(1), ctx);
  throw new EngineError('USAGE', `contract: unknown action '${action ?? ''}'. Actions: check, answer`, 1);
}
