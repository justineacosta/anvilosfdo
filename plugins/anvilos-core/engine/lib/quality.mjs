// Quality Gate Engine and Release Readiness (spec §15, Q08). Everything is computed from recorded evidence.
import { refuse } from './errors.mjs';
import { loadData } from './data.mjs';
import { latestEvidenceFor, commandKey } from './evidence.mjs';
import { fingerprint } from './paths.mjs';
import { coverage } from './requirements.mjs';
import { approvalStatus, openFindings } from './approvals.mjs';
import { riskSummary } from './risks.mjs';
import { setComputed } from './contract.mjs';
import { isTaskVerified } from './verification.mjs';
import { autoAdvance, closePhases } from './phases.mjs';
import { guardVerdict, GUARD_GATE } from './challenge-guard.mjs';

export const QUALITY_GATES = Object.keys(loadData('quality-gates').gates);
const REVIEW_GATES = ['code-review', 'security', 'design-fidelity'];
const TAGGED_GATES = ['accessibility', 'docs', 'operational'];
const NEGATIVE_REVIEW = ['changes-requested', 'rejected'];

export function requiredQualityGates(state, knowledge, config) {
  if (state.path === 'challenge') return ['challenge-integrity'];
  const c = state.classification;
  const req = ['requirements', 'tests'];
  if (knowledge?.scripts?.build || knowledge?.scripts?.typecheck) req.push('build');
  if (c.size !== 'small') req.push('code-review');
  if (c.layers.some(l => ['auth', 'data', 'db', 'api', 'backend'].includes(l)) || ['high', 'critical'].includes(c.risk)) req.push('security');
  if (c.layers.includes('frontend') && config?.quality?.requireAccessibilityReviewForUiChanges !== false) req.push('accessibility');
  if (c.size === 'large') req.push('docs');
  if (state.path === 'release-preparation' || c.size === 'large') req.push('operational');
  if (state.design?.screens?.some(s => !s.retired)) req.push('design-fidelity');
  return req;
}

function liveWaiver(state, gate) {
  for (let i = state.approvals.length - 1; i >= 0; i--) {
    const a = state.approvals[i];
    if (a.waiver === gate && a.decision === 'approved' && !a.stale && a.scopeVersion >= state.scope.currentVersion && (a.planVersion ?? 0) >= state.planVersion) return a;
  }
  return null;
}

function findingsVerdict(state, gate) {
  const open = openFindings(state, { gate });
  const severe = open.filter(f => ['critical', 'high'].includes(f.severity));
  if (severe.length) return { status: 'FAILED', reasons: severe.map(f => `open ${f.severity} finding ${f.id}: ${f.title}`) };
  const medium = open.filter(f => f.severity === 'medium');
  if (medium.length) return { status: 'PASS WITH WARNINGS', reasons: medium.map(f => `open medium finding ${f.id}: ${f.title}`) };
  return { status: 'PASS', reasons: [] };
}

function evaluateRaw(state, gate, ctx) {
  const reasons = [], basis = [];
  // Freshness: evidence fingerprinted over files is stale once those files change (checked only when the project is known).
  const fpCache = new Map();
  const fresh = (e) => {
    if (!ctx.projectDir) return true;
    if (!e.fingerprint) return false;
    const globs = e.fingerprintGlobs || ['**'];
    const key = globs.join('\0');
    if (!fpCache.has(key)) fpCache.set(key, fingerprint(ctx.projectDir, globs));
    return fpCache.get(key) === e.fingerprint;
  };
  const live = state.tasks.filter(t => t.status !== 'cancelled');
  if (gate === GUARD_GATE) return guardVerdict(state, ctx.projectDir);
  if (gate === 'requirements') {
    const approved = state.requirements.filter(r => r.status === 'approved');
    if (!approved.length) return { status: 'BLOCKED', reasons: ['no approved requirements'], basis };
    const cov = coverage(state);
    if (cov.untraced.length) return { status: 'BLOCKED', reasons: cov.untraced.map(r => `requirement ${r} is not traced to a task`), basis };
    return { status: 'PASS', reasons, basis };
  }
  if (gate === 'tests') {
    const withCmds = live.filter(t => t.verification.length);
    if (!withCmds.length) return { status: 'BLOCKED', reasons: ['no verification commands defined on any task'], basis };
    let failed = false, blocked = false;
    for (const t of withCmds) {
      const current = ctx.projectDir ? fingerprint(ctx.projectDir, t.ownedPaths.length ? t.ownedPaths : ['**']) : null;
      for (const v of t.verification) {
        const e = latestEvidenceFor(state, t.id, v);
        if (!e) { blocked = true; reasons.push(`${t.id}: no evidence for \`${commandKey(v)}\``); continue; }
        basis.push(e.id);
        if (e.result !== 'executed-passed') { failed = true; reasons.push(`${t.id}: \`${commandKey(v)}\` failed (${e.id})`); }
        else if (current && (!e.fingerprint || e.fingerprint !== current)) { blocked = true; reasons.push(`${t.id}: evidence ${e.id} is stale (files changed since, or not fingerprinted)`); }
      }
    }
    return { status: failed ? 'FAILED' : blocked ? 'BLOCKED' : 'PASS', reasons, basis };
  }
  if (gate === 'build') {
    const e = [...state.evidence].reverse().find(x => ['build', 'typecheck'].includes(x.kind));
    if (!e) return { status: 'BLOCKED', reasons: ['no build or typecheck evidence (`evidence run --kind build -- …`)'], basis };
    basis.push(e.id);
    if (e.result !== 'executed-passed') return { status: 'FAILED', reasons: [`${e.id} failed`], basis };
    if (!fresh(e)) return { status: 'BLOCKED', reasons: [`${e.id} is stale (project files changed since the build); re-run it`], basis };
    return { status: 'PASS', reasons, basis };
  }
  if (REVIEW_GATES.includes(gate)) {
    const reviews = state.evidence.filter(e => e.kind === 'review' && e.gate === gate);
    const ownerOf = (id) => state.tasks.find(t => t.id === id)?.owner;
    const independentAll = reviews.filter(e => !(e.relatesTo || []).some(id => ownerOf(id) && ownerOf(id) === e.producedBy));
    const staleReviews = independentAll.filter(e => !fresh(e));
    if (staleReviews.length) reasons.push(`${staleReviews.map(e => e.id).join(', ')} stale (reviewed files changed since); re-review required`);
    const independent = independentAll.filter(e => fresh(e));
    if (reviews.length > independent.length) reasons.push(`${reviews.length - independent.length} review(s) ignored: reviewer owns the reviewed task`);
    if (!independent.length) return { status: 'BLOCKED', reasons: [...reasons, 'independent review required'], basis };
    basis.push(...independent.map(e => e.id));
    const covered = new Set(independent.flatMap(e => e.relatesTo || []));
    // design-fidelity covers the tasks that build handed-off screens; the other review gates cover implementation tasks
    const screenTasks = new Set((state.design?.screens || []).filter(s => !s.retired).flatMap(s => s.tasks || []));
    const mustCover = gate === 'design-fidelity' ? live.filter(t => screenTasks.has(t.id)) : live.filter(t => t.kind === 'implementation');
    let unlinked = 0;
    if (gate === 'design-fidelity') {
      // every handed-off screen must be built by a linked task, or nothing would prove its fidelity
      for (const s of (state.design.screens || []).filter(x => !x.retired)) {
        if (!(s.tasks || []).some(id => live.some(t => t.id === id))) { unlinked++; reasons.push(`${s.path} has no linked task (\`design link ${s.path.replace(/\.dc\.html$/i, '')} --tasks T-…\`)`); }
      }
      // a review made before the screen's design last changed (an accepted canvas change) no longer covers it
      for (const t of mustCover) {
        const changedAt = (state.design.screens || []).filter(s => (s.tasks || []).includes(t.id))
          .flatMap(s => state.design.changes.filter(c => c.screen === s.path && c.status === 'accepted').map(c => c.acceptedAt || ''))
          .sort().at(-1);
        if (changedAt && covered.has(t.id) && !independent.some(e => (e.relatesTo || []).includes(t.id) && e.at >= changedAt)) {
          covered.delete(t.id);
          reasons.push(`${t.id}: canvas changed since its fidelity review (accepted ${changedAt}); re-review required`);
        }
      }
    }
    const uncovered = mustCover.filter(t => !covered.has(t.id)).map(t => t.id);
    const verdict = new Map();
    for (const e of independent) for (const key of (e.relatesTo?.length ? e.relatesTo : ['*'])) verdict.set(key, e);
    const negative = [...verdict.values()].filter(e => NEGATIVE_REVIEW.includes(e.result));
    if (negative.length) return { status: 'FAILED', reasons: [...reasons, ...[...new Set(negative)].map(e => `${e.id} review result: ${e.result}`)], basis };
    const fv = findingsVerdict(state, gate);
    if (fv.status === 'FAILED') return { status: 'FAILED', reasons: [...reasons, ...fv.reasons], basis };
    if (uncovered.length) return { status: 'BLOCKED', reasons: [...reasons, `review does not cover: ${uncovered.join(', ')}`], basis };
    if (unlinked) return { status: 'BLOCKED', reasons, basis };
    return { status: fv.status, reasons: [...reasons, ...fv.reasons], basis };
  }
  if (TAGGED_GATES.includes(gate)) {
    const evAll = state.evidence.filter(e => ['review', 'manual'].includes(e.kind) && e.gate === gate);
    const staleEv = evAll.filter(e => e.kind === 'review' && !fresh(e));
    if (staleEv.length) reasons.push(`${staleEv.map(e => e.id).join(', ')} stale (reviewed files changed since); re-review required`);
    const ev = evAll.filter(e => !(e.kind === 'review' && !fresh(e)));
    if (!ev.length) return { status: 'BLOCKED', reasons: [...reasons, `no current ${gate} evidence (\`evidence record\` with gate "${gate}")`], basis };
    basis.push(...ev.map(e => e.id));
    const fv = findingsVerdict(state, gate);
    return { status: fv.status, reasons: fv.reasons, basis };
  }
  return { status: 'NOT APPLICABLE', reasons: ['unknown gate'], basis };
}

/** evaluateGate(state, gate, ctx{ projectDir?, knowledge?, config? }) → { gate, status, reasons, basis, required } */
export function evaluateGate(state, gate, ctx = {}) {
  const required = requiredQualityGates(state, ctx.knowledge, ctx.config).includes(gate);
  if (!required) return { gate, status: 'NOT APPLICABLE', reasons: [], basis: [], required: false };
  const r = evaluateRaw(state, gate, ctx);
  if (['BLOCKED', 'FAILED'].includes(r.status)) {
    const criticalSecurity = gate === 'security' && openFindings(state, { gate: 'security', severities: ['critical'] }).length > 0;
    // challenge-integrity is never waived as a whole: blocks are waived one by one (`challenge waive`).
    const w = gate === GUARD_GATE ? null : liveWaiver(state, gate);
    if (w && !criticalSecurity) return { gate, status: 'PASS WITH WARNINGS', reasons: [...r.reasons, `waived by ${w.id}: "${w.statement}"`], basis: r.basis, required, waiver: w.id };
  }
  return { gate, ...r, required };
}

export function evaluateAll(state, ctx = {}) {
  const out = {};
  for (const g of QUALITY_GATES) out[g] = evaluateGate(state, g, ctx);
  return out;
}

/** readiness(state, ctx) → { status, blockers, warnings, gates } (precedence: BLOCKED > NOT READY > WITH WARNINGS > APPROVED). */
export function readiness(state, ctx = {}) {
  const gates = evaluateAll(state, ctx);
  const required = Object.values(gates).filter(g => g.required);
  const blockers = [], notReady = [], warnings = [];
  for (const g of required) {
    if (g.status === 'FAILED') blockers.push(`quality gate ${g.gate} FAILED: ${g.reasons.join('; ')}`);
    if (g.status === 'BLOCKED') notReady.push(`quality gate ${g.gate} BLOCKED: ${g.reasons.join('; ')}`);
    if (g.status === 'PASS WITH WARNINGS') warnings.push(`quality gate ${g.gate}: ${g.reasons.join('; ')}`);
  }
  const risks = riskSummary(state);
  for (const r of risks.unmitigatedHighOrCritical) blockers.push(`risk ${r} is high/critical with no mitigation`);
  for (const r of risks.openMedium) warnings.push(`risk ${r} (medium) is open`);
  for (const a of approvalStatus(state)) {
    if (a.gate === 'release' || a.status === 'not-required') continue;
    if (a.status === 'stale') blockers.push(`${a.gate} approval is stale (scope or plan changed since)`);
    if (a.status === 'missing') notReady.push(`${a.gate} gate not approved`);
    if (a.status === 'rejected') blockers.push(`${a.gate} gate was rejected`);
  }
  const live = state.tasks.filter(t => t.status !== 'cancelled');
  if (!live.length) notReady.push('no tasks planned');
  for (const t of live) if (t.status !== 'done') notReady.push(`task ${t.id} is ${t.status}`);
  if (state.approvals.some(a => a.waiver && a.decision === 'approved')) warnings.push('one or more quality gates were waived');
  if (!ctx.knowledge) warnings.push('project knowledge missing (`project discover`); build gate requirement unknown');
  const status = blockers.length ? 'BLOCKED' : notReady.length ? 'NOT READY' : warnings.filter(w => !w.startsWith('project knowledge')).length ? 'APPROVED WITH WARNINGS' : 'APPROVED';
  return { status, blockers: [...blockers, ...notReady], warnings, gates };
}

/** Store readiness on state: acceptance.releaseReadiness, quality.gates and computed q08. */
export function applyReadiness(state, result, ctx) {
  state.acceptance.releaseReadiness = result.status;
  state.acceptance.internalQuality = result.status.startsWith('APPROVED') ? 'passed' : result.status === 'BLOCKED' ? 'failed' : 'pending';
  const at = ctx.now();
  for (const [g, r] of Object.entries(result.gates)) state.quality.gates[g] = { status: r.status, required: r.required, reasons: r.reasons, basis: r.basis, evaluatedAt: at };
  setComputed(state, 'q08', { summary: result.status, blockers: result.blockers, warnings: result.warnings, report: 'reports/q08-readiness.md' }, ctx);
  // Phase moves: all work done → implementation complete, QA under way; ready for release → QA/security complete.
  const live = state.tasks.filter(t => t.status !== 'cancelled');
  if (live.length && live.every(t => t.status === 'done')) autoAdvance(state, '06-implementation', '07-qa', ctx);
  if (result.status.startsWith('APPROVED')) autoAdvance(state, '08-security', '09-release', ctx);
  return state;
}

export function completeDelivery(state, { deferRetroReason } = {}, ctx) {
  const open = state.tasks.filter(t => !['done', 'cancelled'].includes(t.status)).map(t => t.id);
  if (open.length) throw refuse('RULE_COMPLETE', `tasks still open: ${open.join(', ')}`);
  const q10 = state.contract.q10;
  const answered = q10.status === 'answered' && !(q10.scopeVersion < state.scope.currentVersion);
  // A challenge requires only Q01 (design: challenge mode), so it completes without a retrospective.
  const retroOptional = !!state.challenge && state.contractDepth.optional.includes('q10');
  if (!answered && !retroOptional) {
    if (!deferRetroReason || !String(deferRetroReason).trim()) throw refuse('RULE_COMPLETE', 'q10 (retrospective) is not answered; answer it or pass --defer-retro "<reason>"');
    state.contract.q10 = { status: 'n/a', reason: `deferred: ${String(deferRetroReason).trim()}`, scopeVersion: state.scope.currentVersion, updatedAt: ctx.now() };
  }
  if (state.status !== 'in_progress') throw refuse('RULE_COMPLETE', `delivery is ${state.status}`);
  state.status = 'completed';
  closePhases(state, ctx);
  state.completedAt = ctx.now();
  return state;
}

export { isTaskVerified };
