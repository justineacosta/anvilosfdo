// risk: add, update, list, none
import { EngineError } from '../lib/errors.mjs';
import { addRisk, updateRisk, riskSummary, recordNoMaterialRisks } from '../lib/risks.mjs';
import { requireArg, requireFlag, readJsonInput, mutate, loadDelivery, print } from './_shared.mjs';

export default async function run(args, ctx) {
  const action = args[0];
  if (action === 'add') {
    const input = readJsonInput(ctx, 'input');
    const s = mutate(ctx, (state) => { addRisk(state, input, ctx); return { event: 'risk.added', ref: state.risks.at(-1).id }; });
    print(ctx, s.risks.at(-1), r => `${r.id}: ${r.severity} — ${r.title}`);
    return 0;
  }
  if (action === 'update') {
    const id = requireArg(args, 1, 'risk-id');
    const patch = readJsonInput(ctx, 'input');
    const s = mutate(ctx, (state) => { updateRisk(state, id, patch, ctx); return { event: 'risk.updated', ref: id }; });
    print(ctx, s.risks.find(r => r.id === id), r => `${r.id}: ${r.status} (${r.severity})`);
    return 0;
  }
  if (action === 'list') {
    const s = loadDelivery(ctx);
    print(ctx, { risks: s.risks, summary: riskSummary(s) }, o => o.risks.map(r => `${r.id} ${r.severity.padEnd(8)} ${r.status.padEnd(9)} ${r.title}${!r.mitigation ? ' (no mitigation)' : ''}`).join('\n') || (o.summary.noMaterialRisks ? `No material risks: ${o.summary.noMaterialRisks.statement}` : 'No risks recorded.'));
    return 0;
  }
  if (action === 'none') {
    const statement = requireFlag(ctx, 'statement');
    mutate(ctx, (state) => { recordNoMaterialRisks(state, statement, ctx); return { event: 'risk.none' }; });
    print(ctx, { noMaterialRisks: statement }, 'Recorded: no material risks.');
    return 0;
  }
  throw new EngineError('USAGE', `risk: unknown action '${action ?? ''}'. Actions: add, update, list, none`, 1);
}
