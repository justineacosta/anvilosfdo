// Reporting Engine: status views and Delivery Intelligence Contract reports (generated facts + human sections).
import { EngineError } from './errors.mjs';
import { QUESTIONS, contractStatus, missing } from './contract.mjs';
import { QUESTION_IDS, TASK_STATUSES } from './schema.mjs';
import { readyTasks, batches, criticalPath } from './tasks.mjs';
import { coverage } from './requirements.mjs';
import { approvalStatus } from './approvals.mjs';
import { riskSummary } from './risks.mjs';
import { findCapability } from './registry.mjs';
import { commandKey, EXEC_KINDS } from './evidence.mjs';
import { replaceGenerated } from './markers.mjs';
import { readDeliveryFile, writeDeliveryFile, paths } from './store.mjs';
import { challengeSummary, clockText, SECURE_ACTION, OVER_ACTION } from './challenge.mjs';
import { existsSync, readdirSync } from 'node:fs';
import { readConfigFile, checkGuardrails } from './settings.mjs';

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

export function status(state, _ctx) {
  const nowIso = _ctx?.now ? _ctx.now() : new Date().toISOString();
  const challenge = challengeSummary(state, nowIso, _ctx?.projectDir ?? null);
  // Derived, never persisted: a challenge in its last stretch (or past the deadline) without a current submission.
  const derived = !challenge || challenge.submitted ? []
    : ['secure', 'submit-now'].includes(challenge.phase) ? [SECURE_ACTION] : challenge.phase === 'over' ? [OVER_ACTION] : [];
  const counts = Object.fromEntries(TASK_STATUSES.map(s => [s, 0]));
  for (const t of state.tasks) counts[t.status]++;
  return {
    deliveryId: state.deliveryId, title: state.title, status: state.status, phase: state.phase, path: state.path,
    classification: state.classification, autonomy: state.autonomy, scopeVersion: state.scope.currentVersion,
    gates: approvalStatus(state, { projectDir: _ctx?.projectDir }).filter(g => g.status !== 'not-required'),
    contract: { missing: missing(state, QUESTION_IDS), stale: contractStatus(state).filter(c => c.stale).map(c => c.q) },
    tasks: { counts, ready: readyTasks(state).map(t => t.id), inProgress: state.tasks.filter(t => t.status === 'in_progress').map(t => t.id) },
    readiness: state.acceptance.releaseReadiness, acceptance: state.acceptance,
    risks: riskSummary(state), budget: state.budget, issues: state.issues, nextActions: [...derived, ...state.nextActions],
    ...(challenge ? { challenge } : {}),
    configWarnings: configWarnings(_ctx?.projectDir),
    updatedAt: state.updatedAt,
  };
}

/** Guardrail warnings for a hand-edited .anvilos/config.json (scope/release dropped); never throws. */
function configWarnings(projectDir) {
  if (!projectDir) return [];
  try { return checkGuardrails(readConfigFile(projectDir).raw); } catch { return []; }
}

/** Compact context block (≤ 25 lines) for agents and the SessionStart hook. */
export function briefStatus(state, ctx) {
  const s = status(state, ctx);
  const c = s.tasks.counts;
  const lines = [
    `Delivery ${s.deliveryId}: ${s.title}`,
    `Status ${s.status} · phase ${s.phase} · path ${s.path} · ${s.classification.size}/${s.classification.risk} · autonomy L${s.autonomy} · scope v${s.scopeVersion}`,
    `Gates: ${s.gates.map(g => `${g.gate}=${g.status}`).join(', ') || 'none'}`,
    `Contract missing: ${s.contract.missing.join(', ') || 'none'}${s.contract.stale.length ? ` · stale: ${s.contract.stale.join(', ')}` : ''}`,
    `Tasks: ${Object.entries(c).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'} · ready: ${s.tasks.ready.slice(0, 8).join(', ') || 'none'}${s.tasks.ready.length > 8 ? '…' : ''}`,
    `Release readiness: ${s.readiness} · risks open ${s.risks.open} (unmitigated high/critical: ${s.risks.unmitigatedHighOrCritical.join(', ') || 'none'})`,
    `Budget: dispatches ${s.budget.used.agentDispatches}/${s.budget.limits.agentDispatches}${s.budget.used.metered ? `; metered ${s.budget.used.metered.tokens} tokens, $${s.budget.used.metered.costUsd} list-price equivalent` : ''}`,
  ];
  if (s.challenge) {
    const ch = s.challenge, sub = ch.submission;
    lines.push(`Challenge: ${clockText(state.challenge, ch.msLeft)} · phase ${ch.phase} · best ${ch.best ? ch.best.value : 'none'} · target ${ch.target ?? 'none'} · submission ${sub ? `${sub.id}${sub.changed ? ' (file changed since)' : ''}` : 'none'}`);
  }
  if (state.design) {
    const pending = state.design.changes.filter(c => c.status === 'pending').length;
    lines.push(`Design: ${state.design.source.title} · ${state.design.screens.filter(x => !x.retired).length} screens · ${pending} pending change(s)`);
  }
  if (s.configWarnings.length) lines.push(`Config: ${s.configWarnings.length} warning(s): ${s.configWarnings.join('; ')} (restore with /anvilos-core:settings)`);
  for (const i of s.issues.slice(-6)) lines.push(`Issue: ${i}`);
  for (const a of s.nextActions.slice(0, 4)) lines.push(`Next: ${a}`);
  if (s.status === 'completed') lines.push('Next: delivery completed. Production release and client acceptance are separate decisions (`approve --op deploy`, `accept --client`).');
  else if (s.status === 'cancelled') lines.push('Next: delivery cancelled; nothing further to do.');
  else if (!s.nextActions.length) lines.push('Next: continue the current phase; see `status --json` for details.');
  return lines.slice(0, 25).join('\n');
}

const HEADINGS = {
  q01: ['Deliverables', 'Functional and non-functional requirements', 'Milestones', 'Acceptance criteria and completion conditions', 'Scope boundaries'],
  q02: ['Business objectives', 'User problems and stakeholder needs', 'Expected outcomes and success metrics', 'Business value', 'Constraints'],
  q03: ['Affected modules, files and components', 'APIs, data and integrations', 'Authentication, authorization and user workflows', 'Tests and documentation affected', 'Regression and compatibility concerns'],
  q04: ['Capability rationale (expertise, complexity, cost, permissions)'],
  q05: ['Handoffs and integration checkpoints', 'Escalation procedures'],
  q06: ['Risk narrative and contingencies'],
  q07: ['Verification strategy (unit, integration, e2e, regression, security, performance, accessibility, acceptance)'],
  q08: [],
  q09: ['Persistent checkpoints and delivery-state recovery', 'Backup and restoration', 'Rollback and forward-recovery strategy', 'Database recovery', 'Incident escalation', 'Recovery verification'],
  q10: ['Successful practices', 'Bottlenecks and repeated failures', 'Technical debt and unnecessary complexity', 'Agent performance, skill and testing gaps', 'Reusable solutions and automation opportunities', 'Recommendations (proposals only — security policies, permissions and quality gates are not changed here)'],
  final: ['Summary for stakeholders'],
};

function reqTable(state) {
  const rows = state.requirements.map(r => `| ${r.id} | ${r.priority} | ${r.status} | ${cell(r.text)} | ${cell(r.acceptance.join('; '))} |`);
  return ['| ID | Priority | Status | Requirement | Acceptance |', '|---|---|---|---|---|', ...(rows.length ? rows : ['| — | | | none recorded | |'])].join('\n');
}

function verificationMatrix(state) {
  const rows = [];
  let written = 0, executed = 0, passed = 0, failed = 0;
  for (const e of state.evidence) {
    if (e.kind === 'written') written++;
    if (EXEC_KINDS.includes(e.kind)) { executed++; if (e.result === 'executed-passed') passed++; else failed++; }
  }
  for (const r of state.requirements.filter(x => x.status !== 'descoped')) {
    const tasks = state.tasks.filter(t => t.status !== 'cancelled' && t.requirements.includes(r.id));
    if (!tasks.length) { rows.push(`| ${r.id} | — | — | 0 | 0 | no (untraced) |`); continue; }
    for (const t of tasks) {
      const w = state.evidence.filter(e => e.kind === 'written' && (e.relatesTo || []).includes(t.id)).length;
      for (const v of (t.verification.length ? t.verification : [null])) {
        if (v === null) { rows.push(`| ${r.id} | ${t.id} | (no command) | ${w} | 0 | n/a |`); continue; }
        const ex = state.evidence.filter(e => EXEC_KINDS.includes(e.kind) && e.verificationKey === commandKey(v) && (e.relatesTo || []).includes(t.id));
        const last = ex.at(-1);
        rows.push(`| ${r.id} | ${t.id} | \`${cell(v)}\` | ${w} | ${ex.length} | ${last ? (last.result === 'executed-passed' ? `yes (${last.id})` : `no (${last.id} failed)`) : 'not run'} |`);
      }
    }
  }
  return [`Tests written: ${written} · executed: ${executed} · passed: ${passed} · failed: ${failed}`, '', '| Requirement | Task | Verification | Written | Executed | Passed |', '|---|---|---|---|---|---|', ...(rows.length ? rows : ['| — | — | — | 0 | 0 | — |'])].join('\n');
}

function generated(state, kind, ctx) {
  const L = [];
  if (kind === 'q01' || kind === 'final') {
    const base = state.scope.baselines.at(-1);
    L.push(`### Requirements (scope version ${state.scope.currentVersion}${base ? `, baseline v${base.version} approved by ${base.approvedBy}` : ', not yet baselined'})`, '', reqTable(state), '');
    if (base?.outOfScope?.length) L.push(`Out of scope: ${base.outOfScope.join('; ')}`, '');
    if (state.changeRequests.length) L.push('### Change requests', '', ...state.changeRequests.map(c => `- ${c.id} (${c.status}): ${c.description}`), '');
  }
  if (kind === 'q02') L.push(`Request: ${state.request}`, '', `Classification: ${state.classification.type}, ${state.classification.size}, risk ${state.classification.risk}${state.classification.layers.length ? `, layers ${state.classification.layers.join(', ')}` : ''}`);
  if (kind === 'q03') {
    L.push('### Planned ownership', '', ...(state.tasks.length ? state.tasks.map(t => `- ${t.id} ${cell(t.title)}: ${t.ownedPaths.join(', ') || '(no owned paths)'}`) : ['- no tasks yet']), '');
    L.push('Run `impact <paths|symbols> --write` to add engine-generated reference facts to this report.');
  }
  if (kind === 'q04' || kind === 'final') {
    L.push('### Task owners', '', '| Task | Owner | Available | Model | Contract | Why |', '|---|---|---|---|---|---|');
    for (const t of state.tasks.filter(x => x.status !== 'cancelled')) {
      const e = ctx.registry ? findCapability(ctx.registry, t.owner, 'agent', ctx.config) : null;
      L.push(`| ${t.id} | ${cell(t.owner)} | ${ctx.registry ? (e ? `yes (${e.source})` : 'NO') : 'unchecked'} | ${cell(e?.model ?? '')} | ${e ? (e.contractComplete ? 'complete' : 'partial') : ''} | ${cell(t.purpose)} |`);
    }
    L.push('');
  }
  if (kind === 'q05' || kind === 'final') {
    L.push('### Execution batches', '', ...batches(state).map((b, i) => `${i + 1}. ${b.join(', ')}`), '', `Critical path: ${criticalPath(state).join(' → ') || 'none'}`, '');
    L.push('| Task | Kind | Owner | Depends on | Owned paths | Isolation | Status |', '|---|---|---|---|---|---|---|');
    for (const t of state.tasks) L.push(`| ${t.id} | ${t.kind} | ${cell(t.owner)} | ${t.dependsOn.join(', ') || '—'} | ${cell(t.ownedPaths.join(', '))} | ${t.isolation} | ${t.status} |`);
    L.push('', `Gates: ${approvalStatus(state, { projectDir: ctx.projectDir }).filter(g => g.status !== 'not-required').map(g => `${g.gate} (${g.status})`).join(', ')}`, `Budget: ${state.budget.limits.agentDispatches} agent dispatches, ${state.budget.limits.retriesPerTask} retries per task, ${state.budget.limits.parallelWriters} parallel writers`, '');
  }
  if (kind === 'q06' || kind === 'final') {
    L.push('### Risk register', '', '| ID | Severity | P×I | Status | Risk | Owner | Mitigation | Contingency |', '|---|---|---|---|---|---|---|---|');
    for (const r of state.risks) L.push(`| ${r.id} | ${r.severity} | ${r.probability}×${r.impact} | ${r.status} | ${cell(r.title)} | ${cell(r.owner)} | ${cell(r.mitigation) || '**none**'} | ${cell(r.contingency)} |`);
    if (!state.risks.length) L.push(`| — | | | | ${state.noMaterialRisks ? `No material risks: ${cell(state.noMaterialRisks.statement)}` : 'none recorded'} | | | |`);
    L.push('');
  }
  if (kind === 'q07' || kind === 'final') L.push('### Requirement → verification matrix', '', verificationMatrix(state), '');
  if (kind === 'q08' || kind === 'final') {
    const r = ctx.readiness;
    const gates = r?.gates ?? state.quality.gates;
    L.push(`### Release readiness: **${r?.status ?? state.acceptance.releaseReadiness}**`, '', '| Quality gate | Required | Status | Basis | Reasons |', '|---|---|---|---|---|');
    for (const [g, v] of Object.entries(gates)) L.push(`| ${g} | ${v.required ? 'yes' : 'no'} | ${v.status} | ${(v.basis || []).join(', ')} | ${cell((v.reasons || []).join('; '))} |`);
    const blockers = r?.blockers ?? state.contract.q08?.blockers ?? [];
    const warnings = r?.warnings ?? state.contract.q08?.warnings ?? [];
    L.push('', '**Blockers**', '', ...(blockers.length ? blockers.map(b => `- ${b}`) : ['- none']), '', '**Warnings**', '', ...(warnings.length ? warnings.map(w => `- ${w}`) : ['- none']), '', 'Production deployment is never authorized by this report; it requires explicit user approval.', '');
  }
  if (kind === 'q09' || kind === 'final') {
    const data = state.classification.layers.filter(l => ['db', 'data'].includes(l));
    if (data.length || state.path === 'database-migration') L.push(`**Data layers in scope (${data.join(', ') || 'migration'}): destructive migrations are not assumed reversible.** Plan backups, verified restores and forward-recovery.`, '');
    const cpDir = ctx.projectDir ? paths(ctx.projectDir, state.deliveryId).checkpoints : null;
    const cps = cpDir && existsSync(cpDir) ? readdirSync(cpDir).sort() : [];
    L.push('### Delivery-state recovery', '', `Checkpoints: ${cps.length ? cps.join(', ') : 'none yet'}`, 'Interrupted work is recovered with `recover reconcile` (read-only; never re-runs commands).', '');
    const cont = state.risks.filter(r => r.contingency);
    if (cont.length) L.push('### Contingencies from the risk register', '', ...cont.map(r => `- ${r.id}: ${cell(r.contingency)}`), '');
  }
  if (kind === 'q10' || kind === 'final') {
    const failed = state.evidence.filter(e => e.result === 'executed-failed').length;
    const retries = state.tasks.reduce((n, t) => n + t.retries, 0);
    L.push('### Delivery facts', '', `- Tasks: ${state.tasks.length} (${state.tasks.filter(t => t.status === 'done').length} done); retries ${retries}; failed evidence runs ${failed}`, `- Agent dispatches: ${state.budget.used.agentDispatches}/${state.budget.limits.agentDispatches}`, ...meteredFacts(state.budget.used.metered), `- Change requests: ${state.changeRequests.length}; scope version ${state.scope.currentVersion}`, ...state.issues.map(i => `- Issue: ${cell(i)}`), '');
  }
  if (kind === 'final') {
    const cov = coverage(state);
    L.push('### Changed files by task', '', ...state.tasks.map(t => `- ${t.id} (${t.status}): ${(t.result?.filesChanged || []).join(', ') || '—'}`), '', `Coverage: approved ${cov.approved}, implemented ${cov.implemented}, untraced ${cov.untraced.join(', ') || 'none'}`, '');
    L.push('### Acceptance', '', `Engineering: ${state.acceptance.engineering} · Internal quality: ${state.acceptance.internalQuality} · Release readiness: ${state.acceptance.releaseReadiness} · Client: ${state.acceptance.client}`, '');
  }
  return L.join('\n').trim();
}

export function reportFile(kind) {
  if (kind === 'final') return 'reports/final-report.md';
  const q = QUESTIONS.find(x => x.id === kind);
  if (!q) throw new EngineError('USAGE', `unknown report '${kind}'. Use q01…q10 or final`, 1);
  return `reports/${q.reportFile}`;
}

export function renderReport(state, kind, ctx) {
  reportFile(kind);
  const q = QUESTIONS.find(x => x.id === kind);
  const title = q ? `# ${q.id.toUpperCase()} — ${q.title}\n\n_${q.output}_ · delivery \`${state.deliveryId}\`` : `# Final delivery report — ${state.title}\n\nDelivery \`${state.deliveryId}\``;
  const human = (HEADINGS[kind] || []).map(h => `## ${h}\n\n_To be completed by the orchestrator from verified information._`).join('\n\n');
  return `${title}\n\n${replaceGenerated(null, generated(state, kind, ctx), 'report').trim()}\n${human ? `\n${human}\n` : ''}`;
}

/** Write or refresh a report; only the generated block is replaced unless force. Returns path relative to the delivery dir. */
export function writeReport(projectDir, state, kind, ctx, { force = false } = {}) {
  const rel = reportFile(kind);
  const existing = force ? null : readDeliveryFile(projectDir, state.deliveryId, rel);
  const content = existing ? replaceGenerated(existing, generated(state, kind, { ...ctx, projectDir }), 'report') : renderReport(state, kind, { ...ctx, projectDir });
  return writeDeliveryFile(projectDir, state.deliveryId, rel, content);
}

/** Real usage recorded by `budget meter --record`, for the retrospective (Q10). */
function meteredFacts(m) {
  if (!m) return ['- Metered usage: not recorded (run `budget meter --record`)'];
  const top = Object.entries(m.byAgent || {}).sort((a, b) => b[1].costUsd - a[1].costUsd).slice(0, 5).map(([k, v]) => `${k} $${v.costUsd} (${v.requests} req)`).join(', ');
  return [`- Metered usage: ${m.tokens} tokens, $${m.costUsd} API list-price equivalent${m.costComplete ? '' : ' (some models unpriced)'}, cache hit rate ${Math.round(m.cacheHitRate * 100)}%, prices as of ${m.pricesAsOf}`, ...(top ? [`- Costliest agents: ${top}`] : [])];
}
