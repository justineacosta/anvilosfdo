// evidence: run, record, list, finding   ·   artifact: add, url, list
import { EngineError } from '../lib/errors.mjs';
import * as store from '../lib/store.mjs';
import { findRecord } from '../lib/ids.mjs';
import { fingerprint } from '../lib/paths.mjs';
import { prepareRun, recordRun, recordEvidence, reviewGlobs, updateFinding, addArtifact, setArtifactUrl } from '../lib/evidence.mjs';
import { requireArg, requireFlag, optFlag, csvFlag, readJsonInput, mutate, loadDelivery, print, resolveDeliveryId } from './_shared.mjs';

function run(ctx) {
  const argv = ctx.flags['--'];
  if (!Array.isArray(argv) || !argv.length) throw new EngineError('USAGE', 'usage: evidence run [--task T-001] [--req REQ-001] [--kind test] [--gate <quality-gate>] -- <command> [args…]', 1);
  const id = resolveDeliveryId(ctx);
  const taskId = optFlag(ctx, 'task');
  const before = store.load(ctx.projectDir, id);
  const task = taskId ? findRecord(before.tasks, taskId, 'task') : null;
  const timeout = Number(optFlag(ctx, 'timeout', '600000'));
  const prepared = prepareRun(ctx.projectDir, task, argv, Number.isFinite(timeout) && timeout > 0 ? timeout : 600000, optFlag(ctx, 'kind', 'command'));
  let entry;
  mutate(ctx, (state) => {
    entry = recordRun(state, { argv, kind: optFlag(ctx, 'kind', 'command'), task: taskId, requirements: csvFlag(ctx, 'req'), gate: optFlag(ctx, 'gate'), ...prepared }, ctx,
      (rel, text) => store.writeDeliveryFile(ctx.projectDir, id, rel, text));
    return { event: 'evidence.recorded', ref: entry.id };
  }, id);
  print(ctx, entry, e => `${e.id}: ${e.result} (exit ${e.exitCode}, ${e.durationMs} ms) — log ${e.log}`);
  return 0;
}

export async function runEvidence(args, ctx) {
  const action = args[0];
  if (action === 'run') return run(ctx);
  if (action === 'record') {
    const input = readJsonInput(ctx, 'input');
    let entry;
    mutate(ctx, (state) => {
      // Reviews are fingerprinted over the files they covered, so later changes make them stale.
      const withFp = input?.kind === 'review' ? (() => { const globs = reviewGlobs(state, input.relatesTo || []); return { ...input, fingerprint: fingerprint(ctx.projectDir, globs), fingerprintGlobs: globs }; })() : input;
      entry = recordEvidence(state, withFp, ctx);
      return { event: 'evidence.recorded', ref: entry.id };
    });
    print(ctx, entry, e => `${e.id}: ${e.kind} ${e.result}${e.findings.length ? ` — ${e.findings.length} finding(s)` : ''}`);
    return 0;
  }
  if (action === 'finding') {
    const ev = requireArg(args, 1, 'evidence-id'), f = requireArg(args, 2, 'finding-id');
    const status = requireFlag(ctx, 'status', 'open|accepted|resolved|false-positive');
    mutate(ctx, (state) => { updateFinding(state, ev, f, status, optFlag(ctx, 'note'), ctx); return { event: 'finding.updated', ref: f }; });
    print(ctx, { finding: f, status }, `${f}: ${status}`);
    return 0;
  }
  if (action === 'list') {
    const s = loadDelivery(ctx);
    print(ctx, s.evidence, xs => xs.map(e => `${e.id} ${e.kind.padEnd(9)} ${String(e.result).padEnd(15)} ${e.command ? e.command.join(' ') : e.summary}`).join('\n') || 'No evidence.');
    return 0;
  }
  throw new EngineError('USAGE', `evidence: unknown action '${action ?? ''}'. Actions: run, record, finding, list`, 1);
}

export async function runArtifact(args, ctx) {
  const action = args[0];
  if (action === 'add') {
    const input = readJsonInput(ctx, 'input');
    const s = mutate(ctx, (state) => { addArtifact(state, input, ctx); return { event: 'artifact.added', ref: state.artifacts.at(-1).id }; });
    print(ctx, s.artifacts.at(-1), a => `${a.id}: ${a.type} ${a.name}${a.type === 'design-mockup' ? ' (design gate now required)' : ''}`);
    return 0;
  }
  if (action === 'url') {
    const id = requireArg(args, 1, 'artifact-id'), url = requireArg(args, 2, 'url');
    const s = mutate(ctx, (state) => { setArtifactUrl(state, id, url, ctx); return { event: 'artifact.published', ref: id }; });
    print(ctx, s.artifacts.find(a => a.id === id), a => `${a.id}: ${a.url}`);
    return 0;
  }
  if (action === 'list') {
    const s = loadDelivery(ctx);
    print(ctx, s.artifacts, xs => xs.map(a => `${a.id} ${a.type.padEnd(16)} ${a.name}  ${a.url || a.path}`).join('\n') || 'No artifacts.');
    return 0;
  }
  throw new EngineError('USAGE', `artifact: unknown action '${action ?? ''}'. Actions: add, url, list`, 1);
}

export default runEvidence;
