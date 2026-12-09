// challenge: start, deadline, status, guard, waive
import { EngineError, refuse } from '../lib/errors.mjs';
import { normalizeGlob } from '../lib/paths.mjs';
import { recordEvidence } from '../lib/evidence.mjs';
import { guardFiles, guardFingerprint, fileFingerprint, scanSelected, toEvidenceFinding, latestGuardScan, liveWaiver, waive as recordWaiver, GUARD_GATE, GUARD_PRODUCER } from '../lib/challenge-guard.mjs';
import { parseDeadline, clockPhase, startChallenge, moveDeadline, fmtLeft } from '../lib/challenge.mjs';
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
    () => `Challenge ${s.deliveryId} (${s.challenge.kind}): ${view.phase}, ${fmtLeft(view.msLeft)} left until ${s.challenge.deadline}${view.deadlinePassed ? ' (the deadline has passed)' : ''}.`);
  return 0;
}

function requireChallenge(s) {
  if (!s.challenge) throw refuse('RULE_CHALLENGE', `delivery '${s.deliveryId}' is not a challenge`);
}

function guardLine(f) {
  return `  ${f.id} ${f.severity === 'block' ? 'BLOCK' : 'warn '} ${f.rule} ${f.file}:${f.line} ${f.detail}${f.waived ? ' [waived]' : ''}`;
}

/** challenge guard [<paths>…]: scan, record review evidence (gate challenge-integrity), exit 2 on unwaived blocks. */
function guard(args, ctx) {
  requireChallenge(loadDelivery(ctx));
  const paths = args.length ? args.map(normalizeGlob) : null;
  const out = mutate(ctx, (s) => {
    requireChallenge(s);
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
    return { event: 'challenge.guard', ref: e.id, result: { evidence: e.id, summary, partial: !!paths, scanned: files.scan.length, skipped: files.skipped, findings, blocks: blocks.length, unwaived, warnings } };
  });
  print(ctx, out, (r) => [
    `${r.evidence}: ${r.summary}.`,
    ...r.findings.map(guardLine),
    ...(r.skipped.length ? [`Not scanned: ${r.skipped.map(x => `${x.file} (${x.reason})`).join(', ')}`] : []),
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

const ACTIONS = { start, deadline, status, guard, waive: waiveFinding };

export default async function run(args, ctx) {
  const fn = ACTIONS[args[0]];
  if (!fn) throw new EngineError('USAGE', `challenge: unknown action '${args[0] ?? ''}'. Actions: ${Object.keys(ACTIONS).join(', ')}`, 1);
  return fn(args.slice(1), ctx);
}
