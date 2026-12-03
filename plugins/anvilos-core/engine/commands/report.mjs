// report: render <q01…q10|final> [--force]
import { EngineError } from '../lib/errors.mjs';
import { writeReport } from '../lib/report.mjs';
import { scanCapabilities } from '../lib/registry.mjs';
import { readiness } from '../lib/quality.mjs';
import { readKnowledge } from '../lib/project.mjs';
import { requireArg, mutate, print } from './_shared.mjs';

export default async function run(args, ctx) {
  if (args[0] !== 'render') throw new EngineError('USAGE', `report: unknown action '${args[0] ?? ''}'. Actions: render`, 1);
  const kind = requireArg(args, 1, 'q01…q10|final');
  if (!/^(q0[1-9]|q10|final)$/.test(kind)) throw new EngineError('USAGE', `unknown report '${kind}'. Use q01…q10 or final`, 1);
  let rel;
  mutate(ctx, (state) => {
    const extra = { config: ctx.config };
    if (['q04', 'final'].includes(kind)) extra.registry = scanCapabilities({ projectDir: ctx.projectDir });
    if (['q08', 'final'].includes(kind)) extra.readiness = readiness(state, { projectDir: ctx.projectDir, knowledge: readKnowledge(ctx.projectDir), config: ctx.config });
    rel = writeReport(ctx.projectDir, state, kind, { ...ctx, ...extra }, { force: ctx.flags.force === true });
    return { event: 'report.rendered', ref: kind };
  });
  print(ctx, { report: kind, path: rel }, `Wrote ${rel} (generated facts refreshed; human sections preserved${ctx.flags.force === true ? ' — overwritten with --force' : ''}).`);
  return 0;
}
