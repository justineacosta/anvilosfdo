// Verification status of a task: every verification command needs passing evidence on the current files.
import { fingerprint } from './paths.mjs';
import { latestEvidenceFor } from './evidence.mjs';

/** → { ok, problems: [{ command, status: 'missing'|'failed'|'stale', evidence? }], basis: evidenceIds } */
export function verificationStatus(projectDir, state, task) {
  const problems = [], basis = [];
  if (!task.verification.length) return { ok: true, problems, basis };
  const current = fingerprint(projectDir, task.ownedPaths.length ? task.ownedPaths : ['**']);
  for (const command of task.verification) {
    const e = latestEvidenceFor(state, task.id, command);
    if (!e) { problems.push({ command, status: 'missing' }); continue; }
    basis.push(e.id);
    if (e.result !== 'executed-passed') problems.push({ command, status: 'failed', evidence: e.id });
    else if (!e.fingerprint || e.fingerprint !== current) problems.push({ command, status: 'stale', evidence: e.id });
  }
  return { ok: problems.length === 0, problems, basis };
}

export function isTaskVerified(projectDir, state, task) {
  return task.status === 'done' && verificationStatus(projectDir, state, task).ok;
}
