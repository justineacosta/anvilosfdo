// approve <gate> | approve --op <class> --target <env> | approve --waiver <gate>  ·  reject <gate>  ·  approvals  ·  accept --client
import { EngineError } from '../lib/errors.mjs';
import * as store from '../lib/store.mjs';
import { approve, approvalStatus, gatePrerequisites, acceptClient, GATES } from '../lib/approvals.mjs';
import { scanCapabilities } from '../lib/registry.mjs';
import { readiness } from '../lib/quality.mjs';
import { readKnowledge } from '../lib/project.mjs';
import { fingerprint } from '../lib/paths.mjs';
import { requireFlag, optFlag, csvFlag, mutate, loadDelivery, print, resolveDeliveryId } from './_shared.mjs';

function gateCtx(ctx, state, gate) {
  const extra = { config: ctx.config };
  if (gate === 'implementation') extra.registry = scanCapabilities({ projectDir: ctx.projectDir });
  if (gate === 'release') extra.readiness = readiness(state, { projectDir: ctx.projectDir, knowledge: readKnowledge(ctx.projectDir), config: ctx.config });
  return { ...ctx, ...extra };
}

function decide(args, ctx, decision) {
  const gate = args[0] && !args[0].startsWith('--') ? args[0] : null;
  const op = optFlag(ctx, 'op'), waiver = optFlag(ctx, 'waiver');
  if (!gate && !op && !waiver) throw new EngineError('USAGE', `usage: ${decision === 'approved' ? 'approve' : 'reject'} <gate> --statement "<user's words>"  (gates: ${GATES.join(', ')}), or --op <class> --target <env>, or --waiver <quality-gate>`, 1);
  const statement = requireFlag(ctx, 'statement', "the user's own words from the conversation");
  const id = resolveDeliveryId(ctx);
  // Approval, checkpoint path and checkpoint snapshot all happen under one lock, so the record names its checkpoint.
  const rec = store.withLock(ctx.projectDir, id, () => {
    const state = store.load(ctx.projectDir, id);
    const projectFingerprint = gate === 'release' && decision === 'approved' ? fingerprint(ctx.projectDir, ['**']) : undefined;
    approve(state, { gate, op, target: optFlag(ctx, 'target'), waiver, decision, statement, outOfScope: csvFlag(ctx, 'out-of-scope'), projectFingerprint }, gateCtx(ctx, state, gate));
    const r = state.approvals.at(-1);
    const label = `${gate} approved`;
    if (gate && decision === 'approved') r.checkpoint = store.nextCheckpointPath(ctx.projectDir, id, label);
    store.save(ctx.projectDir, state, { event: `approval.${decision}`, ref: gate || op || `waiver:${waiver}`, by: ctx.actor }, ctx);
    if (r.checkpoint) store.writeCheckpoint(ctx.projectDir, state, r.checkpoint, label, ctx);
    return r;
  });
  print(ctx, rec, r => `${r.id}: ${r.gate || r.op || `waiver ${r.waiver}`} ${r.decision}${r.checkpoint ? ` (checkpoint ${r.checkpoint})` : ''}`);
  return 0;
}

function list(_args, ctx) {
  const s = loadDelivery(ctx);
  const gates = approvalStatus(s, { projectDir: ctx.projectDir }).map(g => g.status === 'not-required' || g.status === 'approved' ? g : { ...g, prerequisites: gatePrerequisites(s, g.gate, gateCtx(ctx, s, g.gate)) });
  print(ctx, { gates, records: s.approvals }, o => o.gates.filter(g => g.status !== 'not-required').map(g => `${g.gate.padEnd(15)} ${g.status}${g.prerequisites?.unmet?.length ? `  — needs: ${g.prerequisites.unmet.join('; ')}` : ''}`).join('\n'));
  return 0;
}

function accept(_args, ctx) {
  if (ctx.flags.client !== true) throw new EngineError('USAGE', 'usage: accept --client --statement "<client\'s words>"', 1);
  const statement = requireFlag(ctx, 'statement');
  const s = mutate(ctx, (state) => { acceptClient(state, statement, ctx); return { event: 'acceptance.client' }; });
  print(ctx, s.acceptance, a => `client acceptance: ${a.client}`);
  return 0;
}

export const runApprove = (args, ctx) => decide(args, ctx, 'approved');
export const runReject = (args, ctx) => decide(args, ctx, 'rejected');
export const runApprovals = list;
export const runAccept = accept;
export default async function run(args, ctx) { return runApprove(args, ctx); }
