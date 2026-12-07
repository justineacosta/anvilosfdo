// Risk Register (spec Q06, §3).
import { EngineError } from './errors.mjs';
import { nextId, findRecord } from './ids.mjs';

const STATUSES = ['open', 'mitigated', 'accepted', 'closed'];
const EDITABLE = ['title', 'category', 'probability', 'impact', 'owner', 'mitigation', 'contingency', 'affected', 'status'];

export function severityOf(p, i) {
  const s = p * i;
  return s >= 15 ? 'critical' : s >= 10 ? 'high' : s >= 5 ? 'medium' : 'low';
}

function check(r) {
  if (!r.title) throw new EngineError('USAGE', 'risk.title is required', 1);
  for (const k of ['probability', 'impact']) if (!Number.isInteger(r[k]) || r[k] < 1 || r[k] > 5) throw new EngineError('USAGE', `risk.${k} must be an integer 1–5`, 1);
  if (!STATUSES.includes(r.status)) throw new EngineError('USAGE', `risk.status must be one of ${STATUSES.join(', ')}`, 1);
}

export function addRisk(state, input, ctx) {
  const r = {
    id: nextId(state.risks, 'RISK'), title: input?.title, category: input?.category ?? 'technical',
    probability: input?.probability, impact: input?.impact, owner: input?.owner ?? '', mitigation: input?.mitigation ?? '',
    contingency: input?.contingency ?? '', affected: input?.affected ?? [], status: input?.status ?? 'open',
    createdAt: ctx.now(), reassessedAt: ctx.now(),
  };
  check(r);
  r.severity = severityOf(r.probability, r.impact);
  state.risks.push(r);
  return state;
}

export function updateRisk(state, id, patch, ctx) {
  const r = findRecord(state.risks, id, 'risk');
  for (const k of Object.keys(patch || {})) if (!EDITABLE.includes(k)) throw new EngineError('USAGE', `risk field '${k}' cannot be updated`, 1);
  const next = { ...r, ...patch };
  check(next);
  Object.assign(r, next, { severity: severityOf(next.probability, next.impact), reassessedAt: ctx.now() });
  return state;
}

export function riskSummary(state) {
  const open = state.risks.filter(r => r.status === 'open');
  const bySeverity = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const r of open) bySeverity[r.severity]++;
  return {
    total: state.risks.length,
    open: open.length,
    bySeverity,
    unmitigatedHighOrCritical: open.filter(r => ['high', 'critical'].includes(r.severity) && !String(r.mitigation || '').trim()).map(r => r.id),
    openMedium: open.filter(r => r.severity === 'medium').map(r => r.id),
    noMaterialRisks: state.noMaterialRisks,
  };
}

export function recordNoMaterialRisks(state, statement, ctx) {
  if (!statement || !String(statement).trim()) throw new EngineError('USAGE', 'risk none needs --statement explaining why there are no material risks', 1);
  state.noMaterialRisks = { statement: String(statement).trim(), by: ctx.actor, at: ctx.now() };
  return state;
}
