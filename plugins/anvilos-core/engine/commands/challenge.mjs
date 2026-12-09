// challenge: start, deadline, status, guard, waive, submit, report
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { EngineError, refuse } from '../lib/errors.mjs';
import { normalizeGlob, fingerprint } from '../lib/paths.mjs';
import { findRecord } from '../lib/ids.mjs';
import * as store from '../lib/store.mjs';
import { approvalStatus } from '../lib/approvals.mjs';
import { bestScore, rankValue, outputHash } from '../lib/score.mjs';
import { checkSubmission } from '../lib/submission.mjs';
import { renderChallengeReport, scoreText, commandText } from '../lib/challenge-report.mjs';
import { recordSubmissionCheck, checkSummary } from './submission.mjs';
import { recordEvidence, addArtifact } from '../lib/evidence.mjs';
import { guardFiles, guardFingerprint, fileFingerprint, scanSelected, toEvidenceFinding, latestGuardScan, liveWaiver, waive as recordWaiver, GUARD_GATE, GUARD_PRODUCER } from '../lib/challenge-guard.mjs';
import { parseDeadline, clockPhase, startChallenge, moveDeadline, fmtLeft, clockText, deadlineNote } from '../lib/challenge.mjs';
import { createDelivery } from './delivery.mjs';
import { requireArg, requireFlag, optFlag, csvFlag, mutate, loadDelivery, print } from './_shared.mjs';

function slug(title) {
  const s = title.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[^a-z0-9]+/, '').slice(0, 80).replace(/[^a-z0-9]+$/, '');
  return s || 'challenge';
}

function clockView(c, now) {
  const clock = clockPhase(c, now);
  return { ...clock, deadlinePassed: clock.phase === 'over' };
}

function start(args, ctx) {
  const title = requireArg(args, 0, 'title');
  const deadline = parseDeadline(requireFlag(ctx, 'deadline', 'ISO time, +<n>h or +<n>m'), ctx.now());
  if (Date.parse(deadline) <= Date.parse(ctx.now())) throw new EngineError('USAGE', `deadline ${deadline} is not in the future; give a later ISO time, +<n>h or +<n>m (\`challenge deadline\` changes it later)`, 1);
  const kind = requireFlag(ctx, 'kind', 'prediction|algorithmic|system');
  const id = optFlag(ctx, 'id', slug(title));
  const opts = {
    kind, deadline,
    metric: optFlag(ctx, 'metric'), direction: optFlag(ctx, 'direction'), target: optFlag(ctx, 'target'),
    sample: optFlag(ctx, 'sample'), output: optFlag(ctx, 'output'),
    hidden: csvFlag(ctx, 'hidden'), expected: csvFlag(ctx, 'expected'), testData: csvFlag(ctx, 'test-data'),
  };
  const state = createDelivery(ctx, {
    id, title, request: title,
    classification: { type: 'challenge', size: 'small', risk: 'low', greenfield: false, layers: [] },
    configure: (s) => startChallenge(s, opts, ctx),
  });
  print(ctx, { deliveryId: state.deliveryId, path: state.path, challenge: state.challenge, clock: clockView(state.challenge, ctx.now()) },
    () => `Challenge ${state.deliveryId} started (${kind}); deadline ${state.challenge.deadline} (${fmtLeft(clockView(state.challenge, ctx.now()).msLeft)} left); active.`);
  return 0;
}

function deadline(args, ctx) {
  const value = requireArg(args, 0, 'deadline');
  const s = mutate(ctx, (state) => {
    moveDeadline(state, value, optFlag(ctx, 'statement'), ctx);
    return { event: 'challenge.deadline', note: state.challenge.deadline };
  });
  const view = clockView(s.challenge, ctx.now());
  print(ctx, { deadline: s.challenge.deadline, deadlineHistory: s.challenge.deadlineHistory, clock: view }, () => `Deadline now ${s.challenge.deadline} (${fmtLeft(view.msLeft)} left, phase ${view.phase}).`);
  return 0;
}

function status(_args, ctx) {
  const s = loadDelivery(ctx);
  if (!s.challenge) throw new EngineError('USAGE', `delivery '${s.deliveryId}' is not a challenge`, 1);
  const view = clockView(s.challenge, ctx.now());
  print(ctx, { deliveryId: s.deliveryId, challenge: s.challenge, clock: view },
    () => `Challenge ${s.deliveryId} (${s.challenge.kind}): ${view.phase}, ${view.deadlinePassed ? clockText(s.challenge, view.msLeft) : `${fmtLeft(view.msLeft)} left until ${s.challenge.deadline}`}.`);
  return 0;
}

function requireChallenge(s) {
  if (!s.challenge) throw refuse('RULE_CHALLENGE', `delivery '${s.deliveryId}' is not a challenge`);
}

function guardLine(f) {
  return `  ${f.id} ${f.severity === 'block' ? 'BLOCK' : 'warn '} ${f.rule} ${f.file}:${f.line} ${f.detail}${f.waived ? ' [waived]' : ''}`;
}

/** Scan, record review evidence (gate challenge-integrity) and return the summary. Runs inside a mutate callback. */
function scanAndRecord(s, ctx, paths) {
  const files = guardFiles(ctx.projectDir, s.challenge, { paths });
  const cache = new Map();
  const findings = scanSelected(ctx.projectDir, s.challenge, files)
    .map(f => ({ ...f, waived: f.severity === 'block' && !!liveWaiver(s.challenge, f, ctx.projectDir, cache) }));
  const blocks = findings.filter(f => f.severity === 'block');
  const unwaived = blocks.filter(f => !f.waived).length;
  const warnings = findings.length - blocks.length;
  const summary = `Honesty guard${paths ? ` (partial: ${paths.join(', ')})` : ''}: ${files.scan.length} file(s) scanned, ${blocks.length} block(s) (${unwaived} unwaived), ${warnings} warning(s)`;
  const e = recordEvidence(s, { kind: 'review', summary, producedBy: GUARD_PRODUCER, gate: GUARD_GATE, result: unwaived ? 'changes-requested' : 'reviewed', findings: findings.map(toEvidenceFinding) }, ctx);
  e.guardScan = { partial: !!paths, paths: paths || ['**'], scanned: files.scan.length, skipped: files.skipped, ...(paths ? {} : { fingerprint: guardFingerprint(files) }) };
  return { evidence: e.id, summary, partial: !!paths, scanned: files.scan.length, skipped: files.skipped, findings, blocks: blocks.length, unwaived, warnings };
}

/** challenge guard [<paths>…]: scan, record review evidence (gate challenge-integrity), exit 2 on unwaived blocks. */
function guard(args, ctx) {
  requireChallenge(loadDelivery(ctx));
  const paths = args.length ? args.map(normalizeGlob) : null;
  const out = mutate(ctx, (s) => {
    requireChallenge(s);
    const result = scanAndRecord(s, ctx, paths);
    return { event: 'challenge.guard', ref: result.evidence, result };
  });
  print(ctx, out, (r) => [
    `${r.evidence}: ${r.summary}.`,
    ...r.findings.map(guardLine),
    ...(r.partial ? ['Partial scan: the challenge-integrity gate counts whole-project scans only.'] : []),
    ...(r.unwaived ? ['Fix each block, or, only on the user\'s words, `challenge waive <G-id> --statement "…"`.'] : []),
  ].join('\n'));
  return out.unwaived ? 2 : 0;
}

/** challenge waive <G-id> --statement "…": waive one blocking finding of the latest scan while its file is unchanged. */
function waiveFinding(args, ctx) {
  const gid = requireArg(args, 0, 'finding-id');
  const w = mutate(ctx, (s) => {
    requireChallenge(s);
    const scan = latestGuardScan(s);
    const f = scan?.findings.find(x => x.guardId === gid);
    if (!f) throw new EngineError('NOT_FOUND', `finding '${gid}' is not in the latest guard scan${scan ? ` (${scan.id})` : ''}; run \`challenge guard\` and use an id it lists`, 1);
    const rec = recordWaiver(s, f.key, optFlag(ctx, 'statement'), fileFingerprint(ctx.projectDir, f.file), ctx);
    return { event: 'challenge.waive', ref: gid, result: { id: gid, ...rec } };
  });
  print(ctx, w, (r) => `Waived ${r.id} (${r.rule} in ${r.file}: ${r.match}). The waiver lapses when ${r.file} changes.`);
  return 0;
}

/** Score evidence still describing the current files: same fingerprint over its own globs. Newest first. */
function currentScores(s, ctx, pick) {
  const cache = new Map();
  const matches = (e) => {
    if (!e.fingerprint || !e.fingerprintGlobs) return false;
    const key = e.fingerprintGlobs.join('\0');
    if (!cache.has(key)) cache.set(key, fingerprint(ctx.projectDir, e.fingerprintGlobs));
    return cache.get(key) === e.fingerprint;
  };
  return s.evidence.filter(e => pick(e) && matches(e)).reverse();
}

/** The attempt a submission carries: a parsed score run (prediction, algorithmic) or a manual score (system) that still matches the files. */
function attachable(s, ctx) {
  const system = s.challenge.kind === 'system';
  const pick = (e) => system ? e.kind === 'manual' && e.score?.manual : e.kind === 'score' && e.score?.parsed;
  // With an output configured, the attempt must also have been scored on the very bytes being submitted (gitignored files included).
  const current = outputHash(ctx.projectDir, s.challenge.output);
  return currentScores(s, ctx, e => pick(e) && (!s.challenge.output || (e.outputHash != null && e.outputHash === current)))[0] || null;
}

function submissionCheckFor(s, ctx, file, sampleOverride) {
  const samplePath = sampleOverride ?? s.challenge.sample;
  if (!samplePath) throw refuse('RULE_CHALLENGE', 'no sample submission to check against; start the challenge with --sample <file>');
  const read = (rel, what) => {
    try { return readFileSync(path.resolve(ctx.projectDir, rel)); } catch (e) { throw new EngineError('USAGE', `cannot read ${what} ${rel}: ${e.message}`, 1); }
  };
  const result = checkSubmission(read(file, 'submission'), read(samplePath, 'sample'), { idColumn: optFlag(ctx, 'id-column') ?? undefined });
  const ev = recordSubmissionCheck(s, ctx, { file, samplePath, result, summary: checkSummary(file, samplePath, result) });
  return { result, ev };
}

/** challenge submit <file> [--task T-001]: guard, kind check, attach the matching score; never uploads. */
function submit(args, ctx) {
  const file = normalizeGlob(requireArg(args, 0, 'file'));
  requireChallenge(loadDelivery(ctx));
  const out = mutate(ctx, (s) => {
    requireChallenge(s);
    const c = s.challenge;
    const scope = approvalStatus(s, { projectDir: ctx.projectDir }).find(g => g.gate === 'scope');
    // Fail closed: a missing or not-required scope gate means the user's approval can't be checked.
    if (!scope || scope.status === 'not-required') throw refuse('RULE_APPROVAL', 'no scope gate is recorded for this challenge, so the user\'s scope approval cannot be checked; submit refused');
    if (scope.status !== 'approved') throw refuse('RULE_APPROVAL', `scope is not approved (${scope.status}); get the user's approval (\`approve scope --statement "…"\`) before submitting`);
    const taskId = optFlag(ctx, 'task');
    if (taskId) findRecord(s.tasks, taskId, 'task');
    const abs = path.resolve(ctx.projectDir, file);
    if (!existsSync(abs)) throw refuse('RULE_CHALLENGE', `output file not found: ${file}`);
    if (c.output && normalizeGlob(c.output) !== file) throw refuse('RULE_CHALLENGE', `submit the configured output file ${c.output}`);
    // A refusal still saves the guard scan and submission check it recorded; the history says why it was refused.
    const refused = (ref, refusal) => ({ event: 'challenge.submit-refused', ref, note: refusal, result: { refusal } });
    const scan = scanAndRecord(s, ctx, null);
    if (scan.unwaived) return refused(scan.evidence, `${scan.summary}; fix each block or waive it on the user's words (\`challenge waive <G-id> --statement "…"\`)`);
    if (c.kind === 'prediction') {
      const { result, ev } = submissionCheckFor(s, ctx, file, null);
      if (!result.ok) return refused(ev.id, ev.summary);
    }
    const attached = attachable(s, ctx);
    if (!attached) {
      const why = c.kind === 'system' ? 'no manual score matches the current files; record one with `score record` after the last change' : 'no score run matches the current files; run `score run` again';
      return refused(scan.evidence, why);
    }
    const best = bestScore(s);
    // A tie with the best is the best: compare rank values, not evidence ids.
    const isBest = !!best && rankValue(attached) === rankValue(best);
    const rec = { id: `S-${String(c.submissions.length + 1).padStart(3, '0')}`, file, sha256: outputHash(ctx.projectDir, file), evidence: attached.id, best: isBest, at: ctx.now(), ...(taskId ? { task: taskId } : {}) };
    c.submissions.push(rec);
    addArtifact(s, { name: `Submission ${rec.id}`, type: 'other', path: file }, ctx);
    return { event: 'challenge.submit', ref: rec.id, result: { ...rec, score: scoreText(attached), bestEvidence: best?.id ?? null, bestScore: best ? scoreText(best) : null, note: deadlineNote(s, ctx.now()), unfingerprinted: !c.output, notScanned: scan.skipped, command: commandText(attached), outputNotWritten: attached.outputWritten === false ? c.output : null } };
  });
  if (out.refusal) throw refuse('RULE_CHALLENGE', out.refusal);
  print(ctx, out, (r) => [
    `Submitted ${r.id} (score ${r.score}, ${r.best ? 'best' : `best ${r.bestScore} from ${r.bestEvidence}`}). Nothing was uploaded.`,
    `Score from ${r.evidence}: ${r.command}`,
    ...(r.outputNotWritten ? [`Note: score run ${r.evidence} did not write ${r.outputNotWritten}; its score may not describe the submitted file.`] : []),
    ...(r.unfingerprinted ? ['No output file is configured, so the submitted file\'s content isn\'t tied to the score.'] : []),
    ...(r.notScanned.length ? [`Not scanned by the honesty guard: ${r.notScanned.map(x => `${x.file} (${x.reason})`).join(', ')}. Check these by hand.`] : []),
    ...(r.note ? [r.note] : []),
  ].join('\n'));
  return 0;
}

/** challenge report: write reports/challenge.md under the delivery directory. */
function report(_args, ctx) {
  const s = loadDelivery(ctx);
  requireChallenge(s);
  const rel = store.writeDeliveryFile(ctx.projectDir, s.deliveryId, 'reports/challenge.md', renderChallengeReport(s, ctx.now(), ctx.projectDir));
  print(ctx, { path: rel }, `Wrote ${rel}.`);
  return 0;
}

const ACTIONS = { start, deadline, status, guard, waive: waiveFinding, submit, report };

export default async function run(args, ctx) {
  const fn = ACTIONS[args[0]];
  if (!fn) throw new EngineError('USAGE', `challenge: unknown action '${args[0] ?? ''}'. Actions: ${Object.keys(ACTIONS).join(', ')}`, 1);
  return fn(args.slice(1), ctx);
}
