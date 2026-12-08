// Requirement Traceability, scope baselines and change requests (spec §6, §7).
import { EngineError, refuse } from './errors.mjs';
import { nextId, findRecord } from './ids.mjs';

const KINDS = ['functional', 'non-functional', 'business-rule'];
const PRIORITIES = ['must', 'should', 'could'];
const strArr = (v) => Array.isArray(v) && v.every(x => typeof x === 'string');

function buildRequirement(state, input, ctx, extraIds = []) {
  if (!input || typeof input.text !== 'string' || !input.text.trim()) throw new EngineError('USAGE', 'requirement.text is required', 1);
  if (!KINDS.includes(input.kind)) throw new EngineError('USAGE', `requirement.kind must be one of ${KINDS.join(', ')}`, 1);
  if (!PRIORITIES.includes(input.priority)) throw new EngineError('USAGE', `requirement.priority must be one of ${PRIORITIES.join(', ')}`, 1);
  if (!strArr(input.acceptance) || !input.acceptance.length) throw new EngineError('USAGE', 'requirement.acceptance must be a non-empty array of testable criteria', 1);
  const id = nextId([...state.requirements, ...extraIds.map(x => ({ id: x }))], 'REQ');
  const allStories = [...state.requirements.flatMap(r => r.stories || []), ...extraIds.storyIds?.map(x => ({ id: x })) || []];
  const stories = [];
  for (const st of input.stories || []) {
    if (!st || typeof st.text !== 'string') throw new EngineError('USAGE', 'story.text is required', 1);
    const sid = nextId([...allStories, ...stories], 'ST');
    stories.push({ id: sid, text: st.text });
  }
  return { id, text: input.text.trim(), kind: input.kind, priority: input.priority, acceptance: [...input.acceptance], stories, status: 'proposed', createdAt: ctx.now() };
}

export function addRequirement(state, input, ctx) {
  if (state.scope.baselines.length) throw refuse('RULE_SCOPE', 'scope is baselined; new requirements need a change request (`cr add`)');
  state.requirements.push(buildRequirement(state, input, ctx));
  return state;
}

export function addChangeRequest(state, input, ctx) {
  if (!input?.description || !input?.justification) throw new EngineError('USAGE', 'change request needs description and justification', 1);
  for (const r of input.removes || []) findRecord(state.requirements, r, 'requirement');
  for (const r of input.requirements || []) buildRequirement(state, r, ctx);
  state.changeRequests.push({
    id: nextId(state.changeRequests, 'CR'),
    description: input.description, justification: input.justification,
    impact: input.impact ?? '', effort: input.effort ?? '', risk: input.risk ?? '',
    dependencies: input.dependencies ?? [], requirements: input.requirements ?? [], removes: input.removes ?? [],
    acceptanceUpdates: input.acceptanceUpdates ?? [],
    designSnapshot: typeof input.designSnapshot === 'string' && /^\d{3}$/.test(input.designSnapshot) ? input.designSnapshot : null,
    status: 'proposed', approval: null, createdAt: ctx.now(),
  });
  return state;
}

function needStatement(statement) {
  if (typeof statement !== 'string' || statement.trim().length < 2) throw refuse('RULE_APPROVAL', 'an approval needs --statement with the user\'s own words from the conversation');
}

/** Apply an approved CR: scope version +1, add/descope requirements, stale older approvals. */
export function approveChangeRequest(state, crId, statement, ctx) {
  const cr = findRecord(state.changeRequests, crId, 'change request');
  if (cr.status !== 'proposed') throw refuse('RULE_SCOPE', `change request ${crId} is ${cr.status}`);
  needStatement(statement);
  state.scope.currentVersion += 1;
  for (const input of cr.requirements) {
    const r = buildRequirement(state, input, ctx);
    r.status = 'approved';
    r.addedBy = cr.id;
    state.requirements.push(r);
  }
  for (const id of cr.removes) { const r = findRecord(state.requirements, id, 'requirement'); r.status = 'descoped'; r.descopedBy = cr.id; }
  for (const a of state.approvals) if (a.gate && a.scopeVersion < state.scope.currentVersion) a.stale = true;
  const apr = { id: nextId(state.approvals, 'APR'), cr: cr.id, decision: 'approved', statement: statement.trim(), scopeVersion: state.scope.currentVersion, planVersion: state.planVersion, recordedBy: ctx.actor, at: ctx.now(), stale: false };
  state.approvals.push(apr);
  cr.status = 'approved';
  cr.approval = apr.id;
  return state;
}

export function rejectChangeRequest(state, crId, statement, ctx) {
  const cr = findRecord(state.changeRequests, crId, 'change request');
  if (cr.status !== 'proposed') throw refuse('RULE_SCOPE', `change request ${crId} is ${cr.status}`);
  needStatement(statement);
  const apr = { id: nextId(state.approvals, 'APR'), cr: cr.id, decision: 'rejected', statement: statement.trim(), scopeVersion: state.scope.currentVersion, planVersion: state.planVersion, recordedBy: ctx.actor, at: ctx.now(), stale: false };
  state.approvals.push(apr);
  cr.status = 'rejected';
  cr.approval = apr.id;
  return state;
}

const live = (r) => r.status !== 'descoped';
const linkedTasks = (state, reqId) => state.tasks.filter(t => t.status !== 'cancelled' && t.requirements.includes(reqId));

export function trace(state, reqId = null) {
  const reqs = reqId ? [findRecord(state.requirements, reqId, 'requirement')] : state.requirements;
  return reqs.map(r => {
    const tasks = linkedTasks(state, r.id);
    const taskIds = tasks.map(t => t.id);
    return {
      req: { id: r.id, text: r.text, status: r.status, priority: r.priority },
      stories: r.stories,
      tasks: taskIds,
      files: [...new Set(tasks.flatMap(t => t.result?.filesChanged || []))].sort(),
      evidence: state.evidence.filter(e => (e.relatesTo || []).some(x => x === r.id || taskIds.includes(x))).map(e => e.id),
      status: r.status,
    };
  });
}

/** coverage(state, { isTaskVerified }) — verified requires implemented + every linked task verified. */
export function coverage(state, { isTaskVerified = () => false } = {}) {
  const reqs = state.requirements.filter(live);
  const approved = reqs.filter(r => r.status === 'approved');
  const implementedIds = [], verifiedIds = [], blockedIds = [], untraced = [];
  for (const r of approved) {
    const tasks = linkedTasks(state, r.id);
    if (!tasks.length) { untraced.push(r.id); continue; }
    if (tasks.some(t => t.status === 'blocked')) blockedIds.push(r.id);
    if (tasks.every(t => t.status === 'done')) {
      implementedIds.push(r.id);
      if (tasks.every(t => isTaskVerified(t))) verifiedIds.push(r.id);
    }
  }
  return {
    total: reqs.length,
    approved: approved.length,
    implemented: implementedIds.length,
    verified: verifiedIds.length,
    blocked: blockedIds.length,
    untraced,
    unverified: implementedIds.filter(id => !verifiedIds.includes(id)),
    tasksWithoutRequirement: state.tasks.filter(t => t.status !== 'cancelled' && t.kind === 'implementation' && !t.requirements.length).map(t => t.id),
  };
}
