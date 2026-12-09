// Challenge mode: settings, deadline parsing and the clock (design: docs/superpowers/specs/2026-12-09-challenge-mode-design.md).
import { EngineError, refuse } from './errors.mjs';
import { addRequirement } from './requirements.mjs';
import { bestScore, outputHash } from './score.mjs';

export const KINDS = ['prediction', 'algorithmic', 'system'];
export const DIRECTIONS = ['max', 'min'];

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;
const RELATIVE = /^\+(\d+)([hm])$/;

/** parseDeadline("+3h" | "+45m" | ISO time, nowIso) → ISO UTC string. Offset-less ISO times are local. */
export function parseDeadline(value, nowIso) {
  const v = typeof value === 'string' ? value.trim() : '';
  const rel = RELATIVE.exec(v);
  if (rel) {
    const ms = Number(rel[1]) * (rel[2] === 'h' ? 3600000 : 60000);
    return new Date(new Date(nowIso).getTime() + ms).toISOString();
  }
  if (ISO.test(v)) {
    const t = new Date(v);
    if (!Number.isNaN(t.getTime())) return t.toISOString();
  }
  throw new EngineError('USAGE', `cannot read deadline ${JSON.stringify(value ?? '')}; use an ISO time (2026-12-10T18:00 or with an offset), +<n>h or +<n>m`, 1);
}

/** clockPhase({ startedAt, deadline }, nowIso) → { phase, msLeft, share }. Phases by elapsed share: <50% explore, <80% converge, <95% secure, then submit-now, then over. */
export function clockPhase({ startedAt, deadline }, nowIso) {
  const start = new Date(startedAt).getTime();
  const end = new Date(deadline).getTime();
  const now = new Date(nowIso).getTime();
  const total = end - start;
  const elapsed = now - start;
  const msLeft = end - now;
  const share = total > 0 ? elapsed / total : 1;
  let phase;
  if (msLeft <= 0) phase = 'over';
  else if (elapsed * 100 >= total * 95) phase = 'submit-now';
  else if (elapsed * 100 >= total * 80) phase = 'secure';
  else if (elapsed * 100 >= total * 50) phase = 'converge';
  else phase = 'explore';
  return { phase, msLeft, share };
}

/**
 * startChallenge(state, opts, ctx): store the challenge settings on a new delivery and record REQ-001 from its title.
 * opts.deadline must already be an ISO time (see parseDeadline).
 */
export function startChallenge(state, opts, ctx) {
  if (!KINDS.includes(opts.kind)) throw new EngineError('USAGE', `--kind must be one of ${KINDS.join(', ')}`, 1);
  // A prediction score is read by metric name; tests passed default to `passed`; a system challenge may have none (manual scores).
  if (opts.kind === 'prediction' && !opts.metric) throw new EngineError('USAGE', 'a prediction challenge needs --metric <name>, the name the scoring command prints (for example accuracy)', 1);
  const metric = opts.metric ?? (opts.kind === 'algorithmic' ? 'passed' : null);
  const direction = opts.direction ?? 'max';
  if (!DIRECTIONS.includes(direction)) throw new EngineError('USAGE', `--direction must be one of ${DIRECTIONS.join(', ')}`, 1);
  let target = null;
  if (opts.target !== undefined && opts.target !== null) {
    target = Number(opts.target);
    if (!Number.isFinite(target)) throw new EngineError('USAGE', '--target must be a number', 1);
  }
  state.challenge = {
    kind: opts.kind,
    startedAt: state.createdAt,
    deadline: opts.deadline,
    deadlineHistory: [],
    metric,
    direction,
    target,
    sample: opts.sample ?? null,
    output: opts.output ?? null,
    hidden: [...(opts.hidden || [])],
    expected: [...(opts.expected || [])],
    testData: [...(opts.testData || [])],
    waivers: [],
    submissions: [],
  };
  addRequirement(state, {
    text: state.title,
    kind: 'functional',
    priority: 'must',
    acceptance: ['A checked submission is produced before the deadline'],
  }, ctx);
  return state;
}

/** moveDeadline(state, value, statement, ctx): extend or change the deadline on the user's words; history is kept. */
export function moveDeadline(state, value, statement, ctx) {
  if (!state.challenge) throw refuse('RULE_CHALLENGE', 'this delivery is not a challenge');
  if (typeof statement !== 'string' || statement.trim().length < 2) throw refuse('RULE_APPROVAL', 'moving the deadline needs --statement with the user\'s own words from the conversation');
  const to = parseDeadline(value, ctx.now());
  state.challenge.deadlineHistory.push({ at: ctx.now(), from: state.challenge.deadline, to, statement: statement.trim() });
  state.challenge.deadline = to;
  return state;
}

/** "2h 14m" (negative values keep a leading minus). */
export function fmtLeft(ms) {
  const abs = Math.abs(ms);
  const h = Math.floor(abs / 3600000), m = Math.floor((abs % 3600000) / 60000);
  return `${ms < 0 ? '-' : ''}${h}h ${String(m).padStart(2, '0')}m`;
}

function bestOf(state) {
  const e = bestScore(state);
  return e ? { id: e.id, value: e.score.value, of: e.score.of ?? null } : null;
}

/**
 * True when a submission's file no longer has the bytes it was submitted with. Unknown (false) without a project
 * directory or a stored hash (submissions recorded before 0.5.0's final fixes).
 */
export function submissionChanged(sub, projectDir) {
  if (!sub?.sha256 || !projectDir) return false;
  return outputHash(projectDir, sub.file) !== sub.sha256;
}

/**
 * challengeSummary(state, nowIso, projectDir?) → { phase, msLeft, deadline, best, target, submitted, submission } or null for a
 * non-challenge delivery. `submitted` is true only while the latest submission's file is unchanged.
 */
export function challengeSummary(state, nowIso, projectDir = null) {
  const c = state.challenge;
  if (!c) return null;
  const { phase, msLeft } = clockPhase(c, nowIso);
  const last = c.submissions.at(-1);
  const submission = last ? { id: last.id, changed: submissionChanged(last, projectDir) } : null;
  return { phase, msLeft, deadline: c.deadline, best: bestOf(state), target: c.target, submitted: !!submission && !submission.changed, submission };
}

/** "deadline passed <ISO> (2h 05m ago)" once the clock is over, else "<time> left". */
export function clockText(c, msLeft) {
  return msLeft <= 0 ? `deadline passed ${c.deadline} (${fmtLeft(-msLeft)} ago)` : `${fmtLeft(msLeft)} left`;
}

/** deadlineNote(state, nowIso) → "deadline passed <ISO>" once the clock is over, else null. Score and submit still work; they print this. */
export function deadlineNote(state, nowIso) {
  const c = state.challenge;
  if (!c || clockPhase(c, nowIso).phase !== 'over') return null;
  return `deadline passed ${c.deadline}`;
}

export const SECURE_ACTION = 'Challenge clock is in the secure phase: produce a checked submission from the best attempt now (`challenge submit`) before exploring further.';
export const OVER_ACTION = 'Deadline passed: submit what matches the current files now (`challenge submit`), or record extra time on the user\'s words (`challenge deadline <time> --statement "…"`).';
