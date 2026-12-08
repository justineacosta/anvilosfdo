// Lifecycle phase tracking: explicit updates (`delivery phase`) plus forward-only automatic moves on key events.
import { EngineError } from './errors.mjs';
import { PHASE_IDS, PHASE_STATUSES } from './schema.mjs';

const order = (id) => PHASE_IDS.indexOf(id);

/** Recompute state.phase: first in-progress phase, else first pending, else the last phase. */
export function refreshPointer(state) {
  const cur = state.phases.find(p => p.status === 'in_progress') || state.phases.find(p => p.status === 'pending') || state.phases.at(-1);
  state.phase = cur ? cur.id : null;
  return state;
}

/** Explicitly set a phase's status (used by `delivery phase`). Skipping requires a reason. */
export function setPhase(state, id, status, reason, ctx) {
  const p = state.phases.find(x => x.id === id);
  if (!p) throw new EngineError('USAGE', `phase '${id}' is not part of this delivery (phases: ${state.phases.map(x => x.id).join(', ')})`, 1);
  if (!PHASE_STATUSES.includes(status)) throw new EngineError('USAGE', `--status must be one of ${PHASE_STATUSES.join(', ')}`, 1);
  if (status === 'skipped' && !String(reason || '').trim()) throw new EngineError('USAGE', 'skipping a phase requires --reason', 1);
  p.status = status;
  p.skipReason = status === 'skipped' ? String(reason).trim() : null;
  if (reason && status !== 'skipped') p.note = String(reason).trim();
  p.updatedAt = ctx.now();
  return refreshPointer(state);
}

/**
 * Forward-only automatic move: phases up to and including `throughCanonical` that are pending/in_progress become
 * completed; then the first present phase at or after `startCanonical` (if pending) becomes in_progress.
 * Deliberate skipped/blocked statuses are never overridden, and completed phases never regress.
 */
export function autoAdvance(state, throughCanonical, startCanonical, ctx) {
  const now = ctx.now();
  if (throughCanonical) {
    for (const p of state.phases) {
      if (order(p.id) <= order(throughCanonical) && ['pending', 'in_progress'].includes(p.status)) { p.status = 'completed'; p.updatedAt = now; p.auto = true; }
    }
  }
  if (startCanonical) {
    const next = state.phases.find(p => order(p.id) >= order(startCanonical) && p.status !== 'completed' && p.status !== 'skipped');
    if (next && next.status === 'pending') { next.status = 'in_progress'; next.updatedAt = now; next.auto = true; }
  }
  return refreshPointer(state);
}

/** On delivery completion: in-progress phases complete; phases never reached are skipped with a reason. */
export function closePhases(state, ctx) {
  const now = ctx.now();
  for (const p of state.phases) {
    if (p.status === 'in_progress') { p.status = 'completed'; p.updatedAt = now; p.auto = true; }
    else if (p.status === 'pending' || p.status === 'blocked') {
      const handoff = ['10-handoff', '11-improvement'].includes(p.id);
      if (handoff) { p.status = 'completed'; p.auto = true; }
      else { p.status = 'skipped'; p.skipReason = `not reached before the delivery was completed (${now.slice(0, 10)})`; }
      p.updatedAt = now;
    }
  }
  return refreshPointer(state);
}

/** Phase moves triggered by gate approvals. */
export const GATE_ADVANCE = {
  scope: ['02-requirements', null],
  architecture: ['03-architecture', null],
  design: ['04-design', null],
  implementation: ['05-planning', '06-implementation'],
  release: ['09-release', '10-handoff'],
};
