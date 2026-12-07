// Plan Canvas delivery board: a deterministic, self-contained, read-only HTML view of delivery.json.
// No scripts, no external requests; every interpolated value is escaped.
import { contractStatus } from './contract.mjs';
import { approvalStatus } from './approvals.mjs';
import { batches, criticalPath } from './tasks.mjs';
import { coverage } from './requirements.mjs';
import { riskSummary } from './risks.mjs';

export function escapeHtml(v) {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const e = escapeHtml;
const chip = (text, cls) => `<span class="chip ${e(cls)}">${e(text)}</span>`;
const statusClass = (s) => ({ done: 'ok', approved: 'ok', PASS: 'ok', APPROVED: 'ok', answered: 'ok', in_progress: 'run', review: 'run', 'PASS WITH WARNINGS': 'warn', 'APPROVED WITH WARNINGS': 'warn', draft: 'warn', stale: 'warn', blocked: 'bad', failed: 'bad', FAILED: 'bad', BLOCKED: 'bad', rejected: 'bad', missing: 'idle', unanswered: 'idle', pending: 'idle' }[s] || 'idle');

const CSS = `
:root{--bg:#f7f7f5;--fg:#1d1d1b;--muted:#6b6b66;--card:#fff;--line:#e2e1dc;--ok:#1f7a4d;--run:#2458b3;--warn:#a46a00;--bad:#b42318;--idle:#77756f}
@media (prefers-color-scheme: dark){:root{--bg:#161615;--fg:#ecebe6;--muted:#a3a29c;--card:#1f1f1d;--line:#34332f;--ok:#4cc38a;--run:#7aa7ff;--warn:#f0b44c;--bad:#ff7a6b;--idle:#9a9891}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main{max-width:1200px;margin:0 auto;padding:24px}header h1{margin:0 0 4px;font-size:22px}header p{margin:0;color:var(--muted)}
section{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px;margin-top:16px}
h2{font-size:15px;margin:0 0 12px;letter-spacing:.02em;text-transform:uppercase;color:var(--muted)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px}
.stat{border:1px solid var(--line);border-radius:8px;padding:8px 10px}.stat b{display:block;font-size:12px;color:var(--muted);font-weight:500}
.chip{display:inline-block;padding:1px 8px;border-radius:999px;font-size:12px;border:1px solid currentColor}
.ok{color:var(--ok)}.run{color:var(--run)}.warn{color:var(--warn)}.bad{color:var(--bad)}.idle{color:var(--idle)}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}th{font-size:12px;color:var(--muted);font-weight:600}
.lanes{display:flex;gap:12px;overflow-x:auto;padding-bottom:4px}.lane{min-width:230px;flex:0 0 auto}.lane h3{font-size:12px;color:var(--muted);margin:0 0 6px}
.task{border:1px solid var(--line);border-left:4px solid currentColor;border-radius:8px;padding:8px;margin-bottom:8px}.task .t{color:var(--fg);font-weight:600}.task small{color:var(--muted);display:block}
.bar{height:8px;border-radius:4px;background:var(--line);overflow:hidden}.bar i{display:block;height:100%;background:var(--ok)}
details summary{cursor:pointer;color:var(--muted)}code{font-size:12px}
`;

/** renderCanvas(state, ctx) → HTML string */
export function renderCanvas(state, ctx = {}) {
  const contract = contractStatus(state);
  const gates = approvalStatus(state, { projectDir: ctx.projectDir }).filter(g => g.status !== 'not-required');
  const cov = coverage(state);
  const risks = riskSummary(state);
  const crit = new Set(criticalPath(state));
  const byId = new Map(state.tasks.map(t => [t.id, t]));
  const pct = cov.approved ? Math.round((cov.implemented / cov.approved) * 100) : 0;
  const generatedAt = ctx.now ? ctx.now() : state.updatedAt;

  const header = `<header><h1>${e(state.title)}</h1><p>Delivery <code>${e(state.deliveryId)}</code> · ${e(state.path)} · ${e(state.classification.size)} / risk ${e(state.classification.risk)} · autonomy L${e(state.autonomy)} · scope v${e(state.scope.currentVersion)}</p></header>
<section><h2>Overview</h2><div class="grid">
<div class="stat"><b>Status</b>${chip(state.status, statusClass(state.status))}</div>
<div class="stat"><b>Phase</b>${e(state.phase)}</div>
<div class="stat"><b>Release readiness</b>${chip(state.acceptance.releaseReadiness, statusClass(state.acceptance.releaseReadiness))}</div>
<div class="stat"><b>Engineering</b>${e(state.acceptance.engineering)}</div>
<div class="stat"><b>Client acceptance</b>${e(state.acceptance.client)}</div>
<div class="stat"><b>Budget</b>${e(state.budget.used.agentDispatches)} / ${e(state.budget.limits.agentDispatches)} dispatches</div>
</div></section>`;

  const contractHtml = `<section><h2>Delivery Intelligence Contract</h2><div class="scroll"><table><thead><tr><th>Q</th><th>Question</th><th>Status</th><th>Required</th></tr></thead><tbody>
${contract.map(c => `<tr><td>${e(c.q.toUpperCase())}</td><td>${e(c.title)}</td><td>${chip(c.stale ? 'stale' : c.status, statusClass(c.stale ? 'stale' : c.status))}</td><td>${c.required ? 'yes' : 'optional'}</td></tr>`).join('\n')}
</tbody></table></div></section>`;

  const reqHtml = `<section><h2>Requirements &amp; traceability</h2><p>Implemented ${e(cov.implemented)} of ${e(cov.approved)} approved</p><div class="bar"><i style="width:${pct}%"></i></div>
<div class="scroll"><table><thead><tr><th>ID</th><th>Priority</th><th>Status</th><th>Requirement</th><th>Tasks</th></tr></thead><tbody>
${state.requirements.map(r => `<tr><td>${e(r.id)}</td><td>${e(r.priority)}</td><td>${chip(r.status, statusClass(r.status === 'approved' ? 'approved' : 'pending'))}</td><td>${e(r.text)}</td><td>${e(state.tasks.filter(t => t.requirements.includes(r.id)).map(t => t.id).join(', ') || '—')}</td></tr>`).join('\n') || '<tr><td colspan="5">No requirements recorded.</td></tr>'}
</tbody></table></div>${cov.untraced.length ? `<p class="warn">Untraced: ${e(cov.untraced.join(', '))}</p>` : ''}</section>`;

  const lanes = batches(state);
  const taskCard = (t) => `<div class="task ${statusClass(t.status)}"><span class="t">${e(t.id)} · ${e(t.title)}</span><small>${e(t.kind)} · ${e(t.owner)}${crit.has(t.id) ? ' · critical path' : ''}</small><small>${chip(t.status, statusClass(t.status))}${t.isolation === 'worktree' ? ' worktree' : ''}</small>${t.dependsOn.length ? `<small>after ${e(t.dependsOn.join(', '))}</small>` : ''}${t.ownedPaths.length ? `<small><code>${e(t.ownedPaths.join(', '))}</code></small>` : ''}</div>`;
  const placed = new Set(lanes.flat());
  const unplaced = state.tasks.filter(t => !placed.has(t.id));
  const tasksHtml = `<section><h2>Tasks by batch</h2><div class="lanes">
${lanes.map((ids, i) => `<div class="lane"><h3>Batch ${i + 1}</h3>${ids.map(id => taskCard(byId.get(id))).join('')}</div>`).join('\n')}
${unplaced.length ? `<div class="lane"><h3>Unscheduled / cancelled</h3>${unplaced.map(taskCard).join('')}</div>` : ''}
${!state.tasks.length ? '<p>No tasks planned yet.</p>' : ''}</div></section>`;

  const gatesHtml = `<section><h2>Gates &amp; approvals</h2><div class="grid">${gates.map(g => `<div class="stat"><b>${e(g.gate)}</b>${chip(g.status, statusClass(g.status))}</div>`).join('')}</div>
<details><summary>Approval records (${e(state.approvals.length)})</summary><div class="scroll"><table><thead><tr><th>ID</th><th>For</th><th>Decision</th><th>Statement</th><th>At</th></tr></thead><tbody>
${state.approvals.map(a => `<tr><td>${e(a.id)}</td><td>${e(a.gate || a.op || (a.waiver ? `waiver ${a.waiver}` : a.cr))}</td><td>${e(a.decision)}${a.stale ? ' (stale)' : ''}</td><td>${e(a.statement)}</td><td>${e(a.at)}</td></tr>`).join('\n')}
</tbody></table></div></details></section>`;

  const qualityHtml = `<section><h2>Quality gates</h2><div class="grid">${Object.entries(state.quality.gates).filter(([, v]) => v.required).map(([g, v]) => `<div class="stat"><b>${e(g)}</b>${chip(v.status, statusClass(v.status))}</div>`).join('') || '<p>Not evaluated yet (<code>quality readiness</code>).</p>'}</div></section>`;

  const risksHtml = `<section><h2>Risks</h2><div class="scroll"><table><thead><tr><th>ID</th><th>Severity</th><th>Status</th><th>Risk</th><th>Mitigation</th></tr></thead><tbody>
${state.risks.map(r => `<tr><td>${e(r.id)}</td><td>${chip(r.severity, ['critical', 'high'].includes(r.severity) ? 'bad' : r.severity === 'medium' ? 'warn' : 'idle')}</td><td>${e(r.status)}</td><td>${e(r.title)}</td><td>${e(r.mitigation) || '<span class="bad">none</span>'}</td></tr>`).join('\n') || `<tr><td colspan="5">${state.noMaterialRisks ? `No material risks: ${e(state.noMaterialRisks.statement)}` : 'No risks recorded.'}</td></tr>`}
</tbody></table></div><p>Open: ${e(risks.open)} · unmitigated high/critical: ${e(risks.unmitigatedHighOrCritical.join(', ') || 'none')}</p></section>`;

  const evHtml = `<section><h2>Evidence timeline</h2><div class="scroll"><table><thead><tr><th>ID</th><th>Kind</th><th>Result</th><th>What</th><th>By</th><th>Relates to</th></tr></thead><tbody>
${state.evidence.slice(-60).map(x => `<tr><td>${e(x.id)}</td><td>${e(x.kind)}</td><td>${chip(x.result, x.result === 'executed-passed' ? 'ok' : x.result === 'executed-failed' ? 'bad' : 'idle')}</td><td>${e(x.command ? x.command.join(' ') : x.summary)}</td><td>${e(x.producedBy)}</td><td>${e((x.relatesTo || []).join(', '))}</td></tr>`).join('\n') || '<tr><td colspan="6">No evidence recorded.</td></tr>'}
</tbody></table></div></section>`;

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(state.title)} — Anvilos delivery board</title><style>${CSS}</style></head>
<body><main>
${header}
${contractHtml}
${reqHtml}
${tasksHtml}
${gatesHtml}
${qualityHtml}
${risksHtml}
${evHtml}
<p style="color:var(--muted);font-size:12px">Read-only view generated from delivery.json at ${e(generatedAt)}. Changes go through the Anvilos engine, never this page.</p>
</main></body></html>
`;
}
