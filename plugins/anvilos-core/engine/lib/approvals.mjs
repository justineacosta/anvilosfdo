// Human Alignment & Approval Management (spec §33). Records are an audit trail of the user's words,
// not an authentication system: the engine cannot verify who typed the statement.
import { EngineError, refuse } from './errors.mjs';
import { nextId } from './ids.mjs';
import { GATES } from './schema.mjs';
import { missing } from './contract.mjs';
import { validateGraph } from './tasks.mjs';
import { coverage } from './requirements.mjs';
import { findCapability } from './registry.mjs';
import { loadData } from './data.mjs';
import { fingerprint } from './paths.mjs';
import { autoAdvance, GATE_ADVANCE } from './phases.mjs';
import { designApprovalStaleReason } from './design.mjs';

export { GATES };
export const OPERATION_CLASSES = ['deploy', 'publish', 'migration', 'destructive', 'force-push', 'secrets', 'infra', 'external-write', 'credential-change', 'financial'];

function latest(state, gate) {
  for (let i = state.approvals.length - 1; i >= 0; i--) if (state.approvals[i].gate === gate) return state.approvals[i];
  return null;
}

/**
 * Gate approval status. With opts.projectDir, a release approval is also stale when project files changed after it
 * (its recorded fingerprint no longer matches).
 */
export function approvalStatus(state, opts = {}) {
  return GATES.map(gate => {
    if (!state.gates.includes(gate)) return { gate, status: 'not-required' };
    const a = latest(state, gate);
    if (!a) return { gate, status: 'missing' };
    if (a.decision === 'rejected') return { gate, status: 'rejected', approval: a.id };
    let stale = a.stale || a.scopeVersion < state.scope.currentVersion || (gate === 'implementation' && state.planVersion > a.planVersion);
    let reason = stale ? 'scope or plan changed since approval' : null;
    if (!stale && gate === 'release' && opts.projectDir && a.projectFingerprint && fingerprint(opts.projectDir, ['**']) !== a.projectFingerprint) {
      stale = true;
      reason = 'project files changed since release approval';
    }
    if (!stale && gate === 'design') {
      const why = designApprovalStaleReason(state, a);
      if (why) { stale = true; reason = why; }
    }
    return { gate, status: stale ? 'stale' : 'approved', approval: a.id, ...(reason ? { reason } : {}) };
  });
}

export function openFindings(state, { gate = null, severities = null } = {}) {
  const out = [];
  for (const e of state.evidence) {
    if (gate && e.gate !== gate) continue;
    for (const f of e.findings || []) if (f.status === 'open' && (!severities || severities.includes(f.severity))) out.push({ ...f, evidence: e.id, gate: e.gate });
  }
  return out;
}

/** Unmet prerequisites (block approval) and warnings (shown, not blocking) for a gate. */
export function gatePrerequisites(state, gate, ctx = {}) {
  const unmet = [], warnings = [];
  const need = (qs) => { for (const q of missing(state, qs)) unmet.push(`contract ${q} is not answered (or is stale)`); };
  const liveReqs = state.requirements.filter(r => r.status !== 'descoped');
  if (gate === 'scope') {
    need(['q01', 'q02']);
    if (!liveReqs.length) unmet.push('no requirements recorded (`req add`)');
  } else if (gate === 'architecture') {
    need(['q03']);
  } else if (gate === 'design') {
    if (!state.artifacts.some(a => ['design-mockup', 'design-spec'].includes(a.type))) unmet.push('no design-mockup or design-spec artifact registered (`artifact add`)');
  } else if (gate === 'implementation') {
    if (state.gates.includes('scope') && approvalStatus(state).find(a => a.gate === 'scope').status !== 'approved') unmet.push('scope gate is not approved (or approval is stale)');
    need(['q03', 'q04', 'q05', 'q06', 'q07']);
    if (state.contractDepth.required.includes('q06') && !state.risks.length && !state.noMaterialRisks) unmet.push('no risk assessed: add risks (`risk add`) or record `risk none --statement`');
    const live = state.tasks.filter(t => t.status !== 'cancelled');
    if (!live.length) unmet.push('no tasks planned (`task add`)');
    for (const r of coverage(state).untraced) unmet.push(`approved requirement ${r} is not traced to any task`);
    const g = validateGraph(state);
    for (const c of g.cycles) unmet.push(`dependency cycle: ${c.join(' → ')}`);
    for (const m of g.missing) unmet.push(`task ${m.task} depends on missing task ${m.dep}`);
    if (ctx.registry) {
      for (const t of live) {
        if (findCapability(ctx.registry, t.owner, 'agent', ctx.config)) continue;
        const msg = `task ${t.id} owner '${t.owner}' is not an available agent`;
        if (ctx.registry.installedStatus === 'unknown') warnings.push(`${msg} (installed plugins could not be scanned)`); else unmet.push(msg);
      }
    } else warnings.push('capability registry not consulted; task owners unchecked');
  } else if (gate === 'release') {
    const r = ctx.readiness?.status;
    if (!r) unmet.push('release readiness not computed (`quality readiness`)');
    else if (!['APPROVED', 'APPROVED WITH WARNINGS'].includes(r)) unmet.push(`release readiness is ${r}`);
    need(['q09']);
  } else throw new EngineError('USAGE', `unknown gate '${gate}'. Gates: ${GATES.join(', ')}`, 1);
  return { unmet, warnings };
}

function needStatement(statement) {
  if (typeof statement !== 'string' || statement.trim().length < 2) throw refuse('RULE_APPROVAL', 'an approval needs --statement with the user\'s own words from the conversation; never infer approval');
}

/**
 * approve(state, { gate?, op?, target?, waiver?, decision, statement, outOfScope? }, ctx)
 * ctx may carry { registry, config, readiness } for prerequisite checks.
 */
export function approve(state, input, ctx) {
  const { gate, op, target, waiver, decision = 'approved', statement } = input || {};
  needStatement(statement);
  if (!['approved', 'rejected'].includes(decision)) throw new EngineError('USAGE', 'decision must be approved or rejected', 1);
  const base = { id: nextId(state.approvals, 'APR'), decision, statement: statement.trim(), scopeVersion: state.scope.currentVersion, planVersion: state.planVersion, recordedBy: ctx.actor, at: ctx.now(), stale: false };
  if (op) {
    if (!OPERATION_CLASSES.includes(op)) throw new EngineError('USAGE', `--op must be one of ${OPERATION_CLASSES.join(', ')}`, 1);
    if (!target) throw new EngineError('USAGE', 'operation approvals need --target (environment or resource); approvals never carry over to other targets', 1);
    state.approvals.push({ ...base, op, target });
    return state;
  }
  if (waiver) {
    const qualityGates = Object.keys(loadData('quality-gates').gates);
    if (!qualityGates.includes(waiver)) throw new EngineError('USAGE', `--waiver must name a quality gate: ${qualityGates.join(', ')}`, 1);
    if (waiver === 'challenge-integrity') {
      throw refuse('RULE_APPROVAL', 'the challenge-integrity gate cannot be waived as a whole; waive blocking guard findings one by one with `challenge waive <G-id> --statement "<user\'s words>"`');
    }
    if (decision === 'approved' && waiver === 'security' && openFindings(state, { gate: 'security', severities: ['critical'] }).length) {
      throw refuse('RULE_APPROVAL', 'the security gate cannot be waived while critical findings are open');
    }
    state.approvals.push({ ...base, waiver });
    return state;
  }
  if (!GATES.includes(gate)) throw new EngineError('USAGE', `unknown gate '${gate}'. Gates: ${GATES.join(', ')}`, 1);
  if (!state.gates.includes(gate)) throw refuse('RULE_APPROVAL', `'${gate}' is not a gate of this delivery (gates: ${state.gates.join(', ')})`);
  if (decision === 'approved') {
    const { unmet } = gatePrerequisites(state, gate, ctx);
    if (unmet.length) throw refuse('RULE_APPROVAL', `cannot approve ${gate}: ${unmet.join('; ')}`);
  }
  const rec = { ...base, gate };
  if (gate === 'release' && decision === 'approved' && input.projectFingerprint) rec.projectFingerprint = input.projectFingerprint;
  if (gate === 'design' && decision === 'approved' && state.design) rec.designFingerprint = state.design.current.fingerprint;
  state.approvals.push(rec);
  if (decision === 'approved' && GATE_ADVANCE[gate]) autoAdvance(state, GATE_ADVANCE[gate][0], GATE_ADVANCE[gate][1], ctx);
  if (gate === 'scope' && decision === 'approved') {
    for (const r of state.requirements) if (r.status === 'proposed') r.status = 'approved';
    if (!state.scope.baselines.some(b => b.version === state.scope.currentVersion)) {
      state.scope.baselines.push({ version: state.scope.currentVersion, approvedBy: rec.id, requirements: state.requirements.filter(r => r.status === 'approved').map(r => r.id), outOfScope: [...(input.outOfScope || [])], at: rec.at });
    }
  }
  return state;
}

export function acceptClient(state, statement, ctx) {
  needStatement(statement);
  state.acceptance.client = 'accepted';
  state.acceptance.clientStatement = statement.trim();
  state.acceptance.clientAcceptedAt = ctx.now();
  return state;
}
