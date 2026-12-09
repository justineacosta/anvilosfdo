// score: run, record, list
import { statSync } from 'node:fs';
import path from 'node:path';
import { EngineError } from '../lib/errors.mjs';
import * as store from '../lib/store.mjs';
import { findRecord } from '../lib/ids.mjs';
import { fingerprint } from '../lib/paths.mjs';
import { prepareRun, recordRun, recordEvidence } from '../lib/evidence.mjs';
import { parseScore, rankValue, bestScore, outputHash } from '../lib/score.mjs';
import { deadlineNote } from '../lib/challenge.mjs';
import { requireFlag, optFlag, mutate, loadDelivery, print, resolveDeliveryId } from './_shared.mjs';

function needChallenge(state) {
  if (!state.challenge) throw new EngineError('USAGE', `delivery '${state.deliveryId}' is not a challenge; scores belong to a challenge delivery`, 1);
}

function num(ctx, name, required) {
  const raw = required ? requireFlag(ctx, name, 'a number') : optFlag(ctx, name);
  if (raw === null) return null;
  const n = Number(raw);
  if (typeof raw !== 'string' || raw.trim() === '' || !Number.isFinite(n)) throw new EngineError('USAGE', `--${name} must be a number`, 1);
  return n;
}

/** "<sha256>@<mtimeMs>" of the configured output, or null when unset or missing. */
function outputStamp(projectDir, output) {
  const hash = outputHash(projectDir, output);
  if (hash === null) return null;
  try { return `${hash}@${statSync(path.resolve(projectDir, output)).mtimeMs}`; } catch { return null; }
}

function run(ctx) {
  const argv = ctx.flags['--'];
  if (!Array.isArray(argv) || !argv.length) throw new EngineError('USAGE', 'usage: score run [--task T-001] [--pattern <regex>] -- <command> [args…]', 1);
  const id = resolveDeliveryId(ctx);
  const before = store.load(ctx.projectDir, id);
  needChallenge(before);
  const taskId = optFlag(ctx, 'task');
  const task = taskId ? findRecord(before.tasks, taskId, 'task') : null;
  const pattern = optFlag(ctx, 'pattern');
  if (pattern) { try { new RegExp(pattern); } catch { throw new EngineError('USAGE', '--pattern is not a valid regular expression', 1); } }
  if (!pattern && !before.challenge.metric) throw new EngineError('USAGE', 'no metric configured; start the challenge with --metric or pass --pattern', 1);
  const timeout = Number(optFlag(ctx, 'timeout', '600000'));
  const globs = [...new Set(['**', ...(before.challenge.output ? [before.challenge.output] : [])])];
  // Whether the command wrote the configured output: its bytes or modification time differ after the run.
  const outBefore = outputStamp(ctx.projectDir, before.challenge.output);
  const prepared = prepareRun(ctx.projectDir, task, argv, Number.isFinite(timeout) && timeout > 0 ? timeout : 600000, 'score', globs);
  // The score describes what the command produced, so fingerprint after it ran.
  prepared.fingerprintValue = fingerprint(ctx.projectDir, globs);
  const metric = before.challenge.metric;
  const header = `$ ${argv.join(' ')}\n`;
  const body = prepared.run.output.startsWith(header) ? prepared.run.output.slice(header.length) : prepared.run.output;
  const parsed = parseScore(body, { metric, pattern });
  const score = parsed ? { metric, value: parsed.value, of: parsed.of, parsed: true } : { metric, parsed: false };
  const producedHash = outputHash(ctx.projectDir, before.challenge.output);
  const outAfter = outputStamp(ctx.projectDir, before.challenge.output);
  let entry, state;
  state = mutate(ctx, (s) => {
    entry = recordRun(s, { argv, kind: 'score', task: taskId, ...prepared, score, resultOverride: parsed ? 'executed-passed' : 'executed-failed' }, ctx,
      (rel, text) => store.writeDeliveryFile(ctx.projectDir, id, rel, text));
    entry.outputHash = producedHash;
    if (before.challenge.output) entry.outputWritten = outAfter !== null && outAfter !== outBefore;
    return { event: 'evidence.recorded', ref: entry.id };
  }, id);
  const note = deadlineNote(state, ctx.now());
  print(ctx, { ...entry, ...(note ? { deadlineNote: note } : {}) },
    e => `${e.id}: ${parsed ? `${metric ?? 'score'} ${parsed.of ? `${parsed.value}/${parsed.of}` : parsed.value}` : `no ${metric ? `${metric} ` : ''}score found in the output${pattern ? ' (--pattern did not match)' : ''} (failed score run)`} (exit ${e.exitCode}) — log ${e.log}${note ? `\n${note}` : ''}`);
  return 0;
}

function record(ctx) {
  const value = num(ctx, 'value', true), of = num(ctx, 'of', false);
  if (of === 0) throw new EngineError('USAGE', '--of must not be zero', 1);
  const note = requireFlag(ctx, 'note', 'what the score is and where it came from');
  let entry, state;
  state = mutate(ctx, (s) => {
    needChallenge(s);
    const globs = [...new Set(['**', ...(s.challenge.output ? [s.challenge.output] : [])])];
    entry = recordEvidence(s, { kind: 'manual', summary: note, fingerprint: fingerprint(ctx.projectDir, globs), fingerprintGlobs: globs }, ctx);
    entry.score = { metric: s.challenge.metric, value, of, manual: true };
    entry.outputHash = outputHash(ctx.projectDir, s.challenge.output);
    return { event: 'evidence.recorded', ref: entry.id };
  });
  const msg = deadlineNote(state, ctx.now());
  print(ctx, { ...entry, ...(msg ? { deadlineNote: msg } : {}) }, e => `${e.id}: manual ${e.score.metric ?? 'score'} ${e.score.of ? `${e.score.value}/${e.score.of}` : e.score.value}${msg ? `\n${msg}` : ''}`);
  return 0;
}

function list(ctx) {
  const s = loadDelivery(ctx);
  needChallenge(s);
  const scores = s.evidence.filter(e => e.score);
  const best = bestScore(s);
  const rows = scores.map(e => ({ id: e.id, kind: e.kind, at: e.at, result: e.result, exitCode: e.exitCode ?? null, ...e.score, rank: e.score.parsed === false ? null : rankValue(e), best: best?.id === e.id }));
  print(ctx, { metric: s.challenge.metric, direction: s.challenge.direction, best: best?.id ?? null, scores: rows },
    () => rows.map(r => `${r.best ? '*' : ' '} ${r.id} ${r.kind.padEnd(7)} ${r.parsed === false ? 'no score' : `${r.metric ?? 'score'} ${r.of ? `${r.value}/${r.of}` : r.value}`}${r.manual ? ' (manual)' : ''}`).join('\n') || 'No scores.');
  return 0;
}

const ACTIONS = { run: (_a, ctx) => run(ctx), record: (_a, ctx) => record(ctx), list: (_a, ctx) => list(ctx) };

export default async function runScore(args, ctx) {
  const fn = ACTIONS[args[0]];
  if (!fn) throw new EngineError('USAGE', `score: unknown action '${args[0] ?? ''}'. Actions: ${Object.keys(ACTIONS).join(', ')}`, 1);
  return fn(args.slice(1), ctx);
}
