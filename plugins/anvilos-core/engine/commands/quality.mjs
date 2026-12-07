// quality: evaluate [<gate>|--all], readiness
import { EngineError } from '../lib/errors.mjs';
import { readKnowledge } from '../lib/project.mjs';
import { evaluateGate, evaluateAll, readiness, applyReadiness, QUALITY_GATES } from '../lib/quality.mjs';
import { writeReport } from '../lib/report.mjs';
import { mutate, print } from './_shared.mjs';

const qctx = (ctx) => ({ ...ctx, knowledge: readKnowledge(ctx.projectDir), config: ctx.config });

export default async function run(args, ctx) {
  const action = args[0];
  if (action === 'evaluate') {
    const gate = args[1] && !args[1].startsWith('--') ? args[1] : null;
    if (gate && !QUALITY_GATES.includes(gate)) throw new EngineError('USAGE', `unknown quality gate '${gate}'. Gates: ${QUALITY_GATES.join(', ')}`, 1);
    let out;
    mutate(ctx, (state) => {
      const q = qctx(ctx);
      out = gate ? { [gate]: evaluateGate(state, gate, q) } : evaluateAll(state, q);
      for (const [g, r] of Object.entries(out)) state.quality.gates[g] = { status: r.status, required: r.required, reasons: r.reasons, basis: r.basis, evaluatedAt: ctx.now() };
      return { event: 'quality.evaluated', ref: gate };
    });
    print(ctx, out, o => Object.values(o).filter(r => r.required || gate).map(r => `${r.gate.padEnd(14)} ${r.status}${r.reasons.length ? ` — ${r.reasons.join('; ')}` : ''}`).join('\n'));
    return 0;
  }
  if (action === 'readiness') {
    let result;
    mutate(ctx, (state) => { result = readiness(state, qctx(ctx)); applyReadiness(state, result, ctx); writeReport(ctx.projectDir, state, 'q08', { ...ctx, readiness: result }); return { event: 'quality.readiness', note: result.status }; });
    print(ctx, result, r => [`Release readiness: ${r.status}`, ...r.blockers.map(b => `  ✖ ${b}`), ...r.warnings.map(w => `  ! ${w}`), 'Production deployment still requires explicit approval (`approve release` and `approve --op deploy --target production`).'].join('\n'));
    return 0;
  }
  throw new EngineError('USAGE', `quality: unknown action '${action ?? ''}'. Actions: evaluate, readiness`, 1);
}
