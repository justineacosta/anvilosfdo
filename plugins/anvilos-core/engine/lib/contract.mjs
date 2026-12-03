// Delivery Intelligence Contract (spec §3): the ten questions, their answers and staleness.
import { EngineError, refuse } from './errors.mjs';
import { readDeliveryFile } from './store.mjs';
import { QUESTION_IDS } from './schema.mjs';

export const QUESTIONS = [
  { id: 'q01', title: 'What needs to be delivered?', output: 'Delivery Scope and Requirements Brief', reportFile: 'q01-scope.md' },
  { id: 'q02', title: 'Why does it need to be delivered?', output: 'Business Context and Expected Outcomes Brief', reportFile: 'q02-context.md' },
  { id: 'q03', title: 'What will be affected?', output: 'Project Analysis and Change Impact Assessment', reportFile: 'q03-impact.md' },
  { id: 'q04', title: 'Which capabilities should do the work?', output: 'Capability Selection and Delegation Plan', reportFile: 'q04-capabilities.md' },
  { id: 'q05', title: 'How should the work be coordinated?', output: 'Execution and Coordination Plan', reportFile: 'q05-coordination.md' },
  { id: 'q06', title: 'What can go wrong?', output: 'Risk Register and Mitigation Plan', reportFile: 'q06-risks.md' },
  { id: 'q07', title: 'How will we prove it works?', output: 'Verification Strategy and Evidence Report', reportFile: 'q07-verification.md' },
  { id: 'q08', title: 'Is it safe to release?', output: 'Release Readiness Assessment', reportFile: 'q08-readiness.md' },
  { id: 'q09', title: 'Can we recover if something fails?', output: 'Recovery and Continuity Plan', reportFile: 'q09-recovery.md' },
  { id: 'q10', title: 'How can the next delivery be better?', output: 'Delivery Retrospective and Continuous Improvement Report', reportFile: 'q10-retrospective.md' },
];

export function question(q) {
  const found = QUESTIONS.find(x => x.id === q);
  if (!found) throw new EngineError('USAGE', `unknown question '${q}'. Use ${QUESTION_IDS.join(', ')}`, 1);
  return found;
}

const isRequired = (state, q) => state.contractDepth.required.includes(q);
const isStale = (state, a) => (a.status === 'answered' || a.status === 'draft') && !a.computed && Number.isInteger(a.scopeVersion) && a.scopeVersion < state.scope.currentVersion;
const satisfied = (state, a) => (a.status === 'answered' && !isStale(state, a)) || a.status === 'n/a';

/** Record an answer. q08 is computed by quality.readiness and refused here. */
export function answer(state, input, ctx) {
  const { q, status, report, summary, reason, evidence } = input || {};
  question(q);
  if (!['draft', 'answered', 'n/a'].includes(status)) throw new EngineError('USAGE', '--status must be draft, answered or n/a', 1);
  if (q === 'q08') throw refuse('RULE_CONTRACT', 'Q08 is computed from evidence by `quality readiness`; it cannot be answered by hand');
  if (status === 'n/a') {
    if (isRequired(state, q)) throw refuse('RULE_CONTRACT', `${q} is required for a ${state.classification.size} delivery and cannot be marked n/a`);
    if (!reason || !String(reason).trim()) throw new EngineError('USAGE', 'n/a requires --reason', 1);
  }
  if (report) {
    if (readDeliveryFile(ctx.projectDir, state.deliveryId, report) === null) throw refuse('RULE_CONTRACT', `report ${report} does not exist in the delivery directory; write it first (see \`report render ${q}\`)`);
  }
  if (status === 'answered' && !report) {
    if (state.classification.size !== 'small') throw refuse('RULE_CONTRACT', `${q} needs --report <path> for a ${state.classification.size} delivery (summaries are accepted only for small deliveries)`);
    if (!summary || !String(summary).trim()) throw refuse('RULE_CONTRACT', `${q} needs --summary or --report`);
  }
  for (const ev of evidence || []) {
    if (!state.evidence.some(e => e.id === ev)) throw new EngineError('NOT_FOUND', `evidence '${ev}' not found`, 1);
  }
  const entry = { status, scopeVersion: state.scope.currentVersion, updatedAt: ctx.now() };
  if (report) entry.report = report;
  if (summary) entry.summary = String(summary);
  if (reason) entry.reason = String(reason);
  if (evidence?.length) entry.evidence = [...evidence];
  state.contract[q] = entry;
  return state;
}

/** Set a computed answer (used for q08 by quality.readiness). */
export function setComputed(state, q, fields, ctx) {
  state.contract[q] = { status: 'answered', computed: true, scopeVersion: state.scope.currentVersion, updatedAt: ctx.now(), ...fields };
  return state;
}

export function contractStatus(state) {
  return QUESTIONS.map(({ id, title, output }) => {
    const a = state.contract[id] || { status: 'unanswered' };
    return { q: id, title, output, status: a.status, required: isRequired(state, id), stale: isStale(state, a), report: a.report ?? null, summary: a.summary ?? null, computed: !!a.computed };
  });
}

/** Required questions among `qs` that are not satisfied (unanswered, draft or stale). */
export function missing(state, qs) {
  return qs.filter(q => isRequired(state, q) && !satisfied(state, state.contract[q] || { status: 'unanswered' }));
}
