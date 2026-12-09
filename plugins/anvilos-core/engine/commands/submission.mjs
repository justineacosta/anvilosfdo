// submission: check a CSV predictions file against the sample submission
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { EngineError } from '../lib/errors.mjs';
import * as store from '../lib/store.mjs';
import { fingerprint } from '../lib/paths.mjs';
import { recordEvidence } from '../lib/evidence.mjs';
import { checkSubmission } from '../lib/submission.mjs';
import { requireArg, optFlag, mutate, print } from './_shared.mjs';

function readBytes(ctx, rel, what) {
  try { return readFileSync(path.resolve(ctx.projectDir, rel)); }
  catch (e) { throw new EngineError('USAGE', `cannot read ${what} ${rel}: ${e.message}`, 1); }
}

function activeId(ctx) {
  const id = typeof ctx.flags.delivery === 'string' ? ctx.flags.delivery : store.getActive(ctx.projectDir);
  return id && store.exists(ctx.projectDir, id) ? id : null;
}

/** The marker tells the challenge-integrity gate this came from `submission check`; `evidence record` cannot set it. */
export function recordSubmissionCheck(state, ctx, { file, samplePath, result, summary }) {
  const e = recordEvidence(state, { kind: 'artifact-check', summary, result: result.ok ? 'checked' : 'failed', path: file, fingerprint: fingerprint(ctx.projectDir, ['**']), fingerprintGlobs: ['**'] }, ctx);
  e.submissionCheck = { file, sample: samplePath, ok: result.ok, problems: result.problems };
  return e;
}

export function checkSummary(file, samplePath, result) {
  return result.ok
    ? `submission ${file} conforms to ${samplePath}`
    : `submission ${file} does not conform to ${samplePath}: ${result.problems.join('; ')}`;
}

function check(args, ctx) {
  const file = requireArg(args, 0, 'file');
  const id = activeId(ctx);
  const challenge = id ? store.load(ctx.projectDir, id).challenge : null;
  const samplePath = optFlag(ctx, 'sample') ?? challenge?.sample ?? null;
  if (!samplePath) throw new EngineError('USAGE', 'no sample submission; pass --sample <file> or start the challenge with --sample', 1);
  const idColumn = optFlag(ctx, 'id-column') ?? undefined;
  const result = checkSubmission(readBytes(ctx, file, 'submission'), readBytes(ctx, samplePath, 'sample'), { idColumn });
  const summary = checkSummary(file, samplePath, result);
  let note = null, evidence = null;
  if (challenge) {
    const entry = mutate(ctx, (s) => {
      const e = recordSubmissionCheck(s, ctx, { file, samplePath, result, summary });
      return { event: 'evidence.recorded', ref: e.id, result: e };
    }, id);
    evidence = entry.id;
  } else note = 'no active challenge delivery; the check ran but no evidence was recorded';
  print(ctx, { ok: result.ok, file, sample: samplePath, problems: result.problems, evidence, ...(note ? { note } : {}) },
    () => `${result.ok ? 'OK' : 'NOT OK'}: ${summary}${result.ok ? '' : '\n' + result.problems.map(p => `  - ${p}`).join('\n')}${evidence ? `\nrecorded ${evidence}` : ''}${note ? `\n${note}` : ''}`);
  return result.ok ? 0 : 2;
}

export default async function runSubmission(args, ctx) {
  if (args[0] !== 'check') throw new EngineError('USAGE', `submission: unknown action '${args[0] ?? ''}'. Actions: check`, 1);
  return check(args.slice(1), ctx);
}
