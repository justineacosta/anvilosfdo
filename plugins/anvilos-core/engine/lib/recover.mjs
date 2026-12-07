// Recovery Engine (spec §31): reconcile recorded state with the repository. Read-only: never re-runs anything.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { paths } from './store.mjs';
import { gitHead, gitStatus } from './git.mjs';
import { matchesAny } from './paths.mjs';
import { verificationStatus } from './verification.mjs';
import { approvalStatus } from './approvals.mjs';
import { contractStatus } from './contract.mjs';
import { readKnowledge } from './project.mjs';
import { PHASE_IDS } from './schema.mjs';

const CONTRACT_PHASE = { q01: '00-intake', q02: '00-intake', q03: '01-discovery', q04: '05-planning', q05: '05-planning', q06: '05-planning', q07: '05-planning', q08: '09-release', q09: '05-planning', q10: '11-improvement' };
const GATE_PHASE = { scope: '02-requirements', architecture: '03-architecture', design: '04-design', implementation: '05-planning', release: '09-release' };

export function lastCheckpoint(projectDir, id) {
  const dir = paths(projectDir, id).checkpoints;
  if (!existsSync(dir)) return null;
  const files = readdirSync(dir).filter(f => /^\d{3,}-.*\.json$/.test(f)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  if (!files.length) return null;
  const f = files.at(-1);
  try {
    const cp = JSON.parse(readFileSync(path.join(dir, f), 'utf8'));
    return { path: `checkpoints/${f}`, label: cp.label, gitHead: cp.gitHead, at: cp.at };
  } catch { return { path: `checkpoints/${f}`, label: null, gitHead: null, at: null }; }
}

/** Map a canonical phase onto the delivery's own phases: itself if present, else the nearest preceding present phase. */
function phaseIn(state, canonical) {
  if (!canonical) return null;
  const ids = state.phases.map(p => p.id);
  if (ids.includes(canonical)) return canonical;
  const ci = PHASE_IDS.indexOf(canonical);
  const before = ids.filter(id => PHASE_IDS.indexOf(id) <= ci);
  return before.at(-1) ?? ids[0] ?? null;
}

export function reconcile(projectDir, state, _ctx) {
  const findings = [];
  const add = (kind, ref, message, canonical, action) => findings.push({ kind, ref, message, phase: phaseIn(state, canonical), action });
  const p = paths(projectDir, state.deliveryId);

  for (const t of state.tasks.filter(x => x.status === 'in_progress')) {
    add('task-interrupted', t.id, `${t.id} was in progress when the session ended`, '06-implementation', `Inspect the working tree for ${t.id} (${t.ownedPaths.join(', ') || 'no owned paths'}); finish it or reset it with \`task fail ${t.id} --reason …\` before restarting.`);
  }
  for (const e of state.evidence.filter(x => x.log)) {
    if (!existsSync(path.join(p.dir, e.log))) add('evidence-missing', e.id, `log ${e.log} for ${e.id} is missing`, '07-qa', `Re-run the command for ${e.id} with \`evidence run\` (the old result cannot be trusted without its log).`);
  }
  for (const t of state.tasks.filter(x => x.status === 'done' && x.verification.length)) {
    const v = verificationStatus(projectDir, state, t);
    if (!v.ok) add('evidence-stale', t.id, `${t.id} is done but its verification is no longer current: ${v.problems.map(x => `${x.status} ${x.command}`).join('; ')}`, '07-qa', `Re-run ${t.id}'s verification commands with \`evidence run --task ${t.id}\`; do not trust the earlier completion.`);
  }
  for (const a of approvalStatus(state, { projectDir }).filter(x => x.status === 'stale')) {
    add('approval-stale', a.gate, `${a.gate} approval is stale (scope or plan changed after it)`, GATE_PHASE[a.gate], `Ask the user to re-approve the ${a.gate} gate; record their words with \`approve ${a.gate} --statement …\`.`);
  }
  for (const c of contractStatus(state).filter(x => x.stale)) {
    add('contract-stale', c.q, `${c.q} (${c.title}) was answered for an older scope version`, CONTRACT_PHASE[c.q], `Refresh ${c.q} and re-answer it with \`contract answer ${c.q}\`.`);
  }
  const head = gitHead(projectDir);
  const cp = lastCheckpoint(projectDir, state.deliveryId);
  if (cp?.gitHead && head && cp.gitHead !== head) add('head-moved', head, `git HEAD moved from ${cp.gitHead.slice(0, 7)} (checkpoint ${cp.path}) to ${head.slice(0, 7)}`, null, 'Review commits since the last checkpoint (`git log <checkpoint>..HEAD`) before trusting earlier conclusions.');
  const owned = state.tasks.filter(t => t.status !== 'cancelled').flatMap(t => t.ownedPaths);
  const unowned = gitStatus(projectDir).map(s => s.path).filter(f => !f.startsWith('.anvilos/') && !matchesAny(f, owned));
  if (unowned.length) add('unowned-changes', null, `uncommitted changes outside every task's owned paths: ${unowned.slice(0, 20).join(', ')}${unowned.length > 20 ? ` (+${unowned.length - 20} more)` : ''}`, '06-implementation', 'Decide whether these changes belong to the delivery (add or update a task, or a change request) or should be left alone; never discard them without the user.');
  const k = readKnowledge(projectDir);
  if (k?.stale) add('knowledge-stale', null, 'project knowledge was captured at an older commit', '01-discovery', 'Run `project discover` to refresh project knowledge.');

  const order = (ph) => (ph ? PHASE_IDS.indexOf(ph) : Infinity);
  const withPhase = findings.filter(f => f.phase);
  const earliestInvalidPhase = withPhase.length ? withPhase.reduce((a, b) => (order(b.phase) < order(a.phase) ? b : a)).phase : null;
  return { deliveryId: state.deliveryId, gitHead: head, lastCheckpoint: cp, findings, earliestInvalidPhase, nextActions: findings.map(f => f.action) };
}
