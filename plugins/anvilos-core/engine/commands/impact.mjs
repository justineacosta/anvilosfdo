// impact <targets…> [--write]
import { EngineError } from '../lib/errors.mjs';
import * as store from '../lib/store.mjs';
import { impact, renderImpact } from '../lib/impact.mjs';
import { replaceGenerated } from '../lib/markers.mjs';
import { recordEvidence } from '../lib/evidence.mjs';
import { mutate, print, resolveDeliveryId } from './_shared.mjs';

export default async function run(args, ctx) {
  const targets = args.filter(a => !a.startsWith('--'));
  if (!targets.length) throw new EngineError('USAGE', 'usage: impact <path|glob|symbol>… [--write] [--json]', 1);
  const activeId = store.getActive(ctx.projectDir);
  const state = (typeof ctx.flags.delivery === 'string' || activeId) && store.exists(ctx.projectDir, typeof ctx.flags.delivery === 'string' ? ctx.flags.delivery : activeId) ? store.load(ctx.projectDir, resolveDeliveryId(ctx)) : null;
  const result = impact(ctx.projectDir, state, targets);
  if (ctx.flags.write === true) {
    const id = resolveDeliveryId(ctx);
    mutate(ctx, (s) => {
      const rel = 'reports/q03-impact.md';
      const existing = store.readDeliveryFile(ctx.projectDir, id, rel) ?? '# Q03 — What will be affected?\n\nProject Analysis and Change Impact Assessment.\n';
      store.writeDeliveryFile(ctx.projectDir, id, rel, replaceGenerated(existing, renderImpact(result), 'impact'));
      const e = recordEvidence(s, { kind: 'manual', summary: `Impact facts for ${targets.join(', ')}: ${result.files.length} files, ${result.references.length} references, ${result.tests.length} tests`, producedBy: 'impact-engine', relatesTo: result.owningTasks, path: rel }, ctx);
      result.evidence = e.id;
      result.report = rel;
      return { event: 'impact.written', ref: e.id };
    }, id);
  }
  print(ctx, result, r => renderImpact(r));
  return 0;
}
