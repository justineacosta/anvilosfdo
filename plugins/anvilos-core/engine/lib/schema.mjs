// Hand-written validators for delivery state (schema v2) and project config.
// The JSON Schema files in /schemas document the same shapes for editors and readers.

export const DELIVERY_STATUSES = ['in_progress', 'paused', 'blocked', 'completed', 'cancelled'];
export const SIZES = ['small', 'standard', 'large'];
export const RISKS = ['low', 'medium', 'high', 'critical'];
export const GATES = ['scope', 'architecture', 'design', 'implementation', 'release'];
export const PHASE_IDS = ['00-intake', '01-discovery', '02-requirements', '03-architecture', '04-design', '05-planning', '06-implementation', '07-qa', '08-security', '09-release', '10-handoff', '11-improvement'];
export const PHASE_STATUSES = ['pending', 'in_progress', 'completed', 'blocked', 'skipped'];
export const TASK_STATUSES = ['pending', 'in_progress', 'review', 'done', 'blocked', 'failed', 'cancelled'];
export const TASK_KINDS = ['analysis', 'design', 'implementation', 'test', 'review', 'docs', 'release'];
export const QUESTION_IDS = ['q01', 'q02', 'q03', 'q04', 'q05', 'q06', 'q07', 'q08', 'q09', 'q10'];
export const CONTRACT_STATUSES = ['unanswered', 'draft', 'answered', 'n/a'];
export const QUALITY_STATUSES = ['PASS', 'PASS WITH WARNINGS', 'BLOCKED', 'FAILED', 'NOT APPLICABLE'];
export const READINESS = ['APPROVED', 'APPROVED WITH WARNINGS', 'BLOCKED', 'NOT READY'];
export const CAPABILITY_SOURCES = ['installed', 'bundled', 'project'];

const ARRAY_FIELDS = ['phases', 'gates', 'requirements', 'changeRequests', 'tasks', 'approvals', 'risks', 'evidence', 'artifacts', 'decisions', 'assumptions', 'issues', 'nextActions', 'history'];

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isInt = (v) => Number.isInteger(v);

/** Validate a delivery state object. Returns a list of error messages (empty = valid). */
export function validateDelivery(s) {
  const e = [];
  if (!isObj(s)) return ['delivery: must be an object'];
  if (s.schemaVersion !== 2) e.push('schemaVersion: must be 2');
  if (typeof s.deliveryId !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,79}$/.test(s.deliveryId)) e.push('deliveryId: invalid');
  for (const k of ['title', 'request', 'createdAt', 'updatedAt']) if (typeof s[k] !== 'string') e.push(`${k}: must be a string`);
  if (!DELIVERY_STATUSES.includes(s.status)) e.push(`status: must be one of ${DELIVERY_STATUSES.join(', ')}`);
  if (!isInt(s.autonomy) || s.autonomy < 1 || s.autonomy > 4) e.push('autonomy: must be an integer 1–4');
  if (!isInt(s.planVersion) || s.planVersion < 0) e.push('planVersion: must be a non-negative integer');
  for (const k of ARRAY_FIELDS) if (!Array.isArray(s[k])) e.push(`${k}: must be an array`);

  const c = s.classification;
  if (!isObj(c)) e.push('classification: must be an object');
  else {
    if (typeof c.type !== 'string') e.push('classification.type: must be a string');
    if (!SIZES.includes(c.size)) e.push(`classification.size: must be one of ${SIZES.join(', ')}`);
    if (!RISKS.includes(c.risk)) e.push(`classification.risk: must be one of ${RISKS.join(', ')}`);
    if (!Array.isArray(c.layers)) e.push('classification.layers: must be an array');
  }
  if (Array.isArray(s.gates)) for (const g of s.gates) if (!GATES.includes(g)) e.push(`gates: unknown gate '${g}'`);
  if (Array.isArray(s.phases)) s.phases.forEach((p, i) => {
    if (!isObj(p) || typeof p.id !== 'string') e.push(`phases[${i}].id: must be a string`);
    else if (!PHASE_STATUSES.includes(p.status)) e.push(`phases[${i}].status: invalid`);
  });
  if (!isObj(s.contract)) e.push('contract: must be an object');
  else for (const q of QUESTION_IDS) {
    const a = s.contract[q];
    if (!isObj(a)) e.push(`contract.${q}: missing`);
    else if (!CONTRACT_STATUSES.includes(a.status)) e.push(`contract.${q}.status: invalid`);
  }
  if (!isObj(s.contractDepth) || !Array.isArray(s.contractDepth.required) || !Array.isArray(s.contractDepth.optional)) e.push('contractDepth: must have required[] and optional[]');
  if (!isObj(s.scope) || !isInt(s.scope.currentVersion) || !Array.isArray(s.scope.baselines)) e.push('scope: must have currentVersion and baselines[]');
  if (!isObj(s.budget) || !isObj(s.budget.limits) || !isObj(s.budget.used)) e.push('budget: must have limits and used');
  if (!isObj(s.quality) || !isObj(s.quality.gates)) e.push('quality: must have gates');
  if (!isObj(s.acceptance)) e.push('acceptance: must be an object');
  else if (!READINESS.includes(s.acceptance.releaseReadiness)) e.push('acceptance.releaseReadiness: invalid');

  if (Array.isArray(s.tasks)) s.tasks.forEach((t, i) => {
    if (!isObj(t) || typeof t.id !== 'string') e.push(`tasks[${i}].id: must be a string`);
    if (!TASK_STATUSES.includes(t?.status)) e.push(`tasks[${i}].status: must be one of ${TASK_STATUSES.join(', ')}`);
  });
  for (const k of ['requirements', 'approvals', 'risks', 'evidence', 'artifacts', 'changeRequests', 'decisions']) {
    if (Array.isArray(s[k])) s[k].forEach((r, i) => { if (!isObj(r) || typeof r.id !== 'string') e.push(`${k}[${i}].id: must be a string`); });
  }
  if (s.design !== undefined && s.design !== null) {
    const d = s.design;
    if (!isObj(d)) e.push('design: must be an object');
    else {
      if (!isObj(d.source) || typeof d.source.url !== 'string') e.push('design.source.url: must be a string');
      if (!isObj(d.current) || typeof d.current.fingerprint !== 'string') e.push('design.current.fingerprint: must be a string');
      for (const k of ['screens', 'checks', 'changes', 'snapshots', 'declined']) if (!Array.isArray(d[k])) e.push(`design.${k}: must be an array`);
    }
  }
  if (s.challenge !== undefined && s.challenge !== null) {
    const c = s.challenge;
    if (!isObj(c)) e.push('challenge: must be an object');
    else {
      if (!['prediction', 'algorithmic', 'system'].includes(c.kind)) e.push('challenge.kind: must be prediction, algorithmic or system');
      for (const k of ['startedAt', 'deadline']) if (typeof c[k] !== 'string' || Number.isNaN(Date.parse(c[k]))) e.push(`challenge.${k}: must be an ISO time string`);
      if (!['max', 'min'].includes(c.direction)) e.push('challenge.direction: must be max or min');
      if (c.target !== null && c.target !== undefined && typeof c.target !== 'number') e.push('challenge.target: must be a number or null');
      for (const k of ['deadlineHistory', 'hidden', 'expected', 'testData', 'waivers', 'submissions']) if (!Array.isArray(c[k])) e.push(`challenge.${k}: must be an array`);
    }
  }
  return e;
}

/** Validate project config (.anvilos/config.json). Unknown keys are allowed (v0.1.0 compatibility). */
export function validateConfig(cfg) {
  const e = [];
  if (!isObj(cfg)) return ['config: must be an object'];
  if (cfg.autonomy !== undefined) {
    if (cfg.autonomy === 5) e.push('autonomy: Level 5 is not implemented (roadmap P4)');
    else if (!isInt(cfg.autonomy) || cfg.autonomy < 1 || cfg.autonomy > 4) e.push('autonomy: must be an integer 1–4');
  }
  if (cfg.gates !== undefined) {
    if (!isObj(cfg.gates)) e.push('gates: must be an object');
    else if (cfg.gates.bySize !== undefined) {
      if (!isObj(cfg.gates.bySize)) e.push('gates.bySize: must be an object');
      else for (const [size, list] of Object.entries(cfg.gates.bySize)) {
        if (!SIZES.includes(size)) e.push(`gates.bySize: unknown size '${size}'`);
        if (!Array.isArray(list)) e.push(`gates.bySize.${size}: must be an array`);
        else for (const g of list) if (!GATES.includes(g)) e.push(`gates.bySize.${size}: unknown gate '${g}'`);
      }
    }
  }
  if (cfg.budgets !== undefined) {
    if (!isObj(cfg.budgets)) e.push('budgets: must be an object');
    else for (const [k, v] of Object.entries(cfg.budgets)) {
      if (SIZES.includes(k)) {
        if (!isObj(v)) e.push(`budgets.${k}: must be an object`);
        else for (const [lk, lv] of Object.entries(v)) if (!(typeof lv === 'number' && lv > 0)) e.push(`budgets.${k}.${lk}: must be a positive number`);
      } else if (['retriesPerTask', 'parallelWriters'].includes(k) && !(isInt(v) && v > 0)) e.push(`budgets.${k}: must be a positive integer`);
    }
  }
  if (cfg.capabilityPreference !== undefined) {
    if (!Array.isArray(cfg.capabilityPreference) || cfg.capabilityPreference.some(x => !CAPABILITY_SOURCES.includes(x))) e.push(`capabilityPreference: must be an array of ${CAPABILITY_SOURCES.join(', ')}`);
  }
  const extra = cfg.sensitiveOperations?.extraPatterns;
  if (extra !== undefined) {
    if (!Array.isArray(extra)) e.push('sensitiveOperations.extraPatterns: must be an array');
    else extra.forEach((p, i) => { try { new RegExp(p, 'i'); } catch { e.push(`sensitiveOperations.extraPatterns[${i}]: invalid regular expression`); } });
  }
  if (cfg.projectId !== undefined && cfg.projectId !== null && typeof cfg.projectId !== 'string') e.push('projectId: must be a string');
  return e;
}
