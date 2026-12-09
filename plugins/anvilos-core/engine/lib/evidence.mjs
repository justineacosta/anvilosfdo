// Evidence Registry & Artifact Management (spec §15, §32). Executed results come only from executeCommand.
import { spawnPortable } from './spawn.mjs';
import { EngineError, refuse } from './errors.mjs';
import { nextId, findRecord } from './ids.mjs';
import { redact } from './redact.mjs';
import { gitHead } from './git.mjs';
import { fingerprint } from './paths.mjs';

/** Normalized key for matching a verification command string to an evidence command. */
export function commandKey(cmd) {
  return (Array.isArray(cmd) ? cmd.join(' ') : String(cmd)).trim().replace(/\s+/g, ' ');
}

export const LOG_CAP = 65536;
const TRUNCATED = '\n[anvilos: log truncated at 64 KB]\n';
export const EXEC_KINDS = ['test', 'build', 'lint', 'typecheck', 'command', 'scan', 'score'];
export const REVIEW_RESULTS = ['reviewed', 'approved', 'changes-requested', 'rejected'];
export const RECORD_KINDS = ['review', 'manual', 'written', 'not-applicable', 'artifact-check'];
export const ARTIFACT_TYPES = ['design-mockup', 'design-spec', 'requirements-spec', 'architecture', 'adr', 'api-spec', 'test-report', 'security-report', 'release-report', 'retrospective', 'board', 'discovery-report', 'other'];
const SEVERITIES = ['critical', 'high', 'medium', 'low', 'info'];
const FINDING_STATUSES = ['open', 'accepted', 'resolved', 'false-positive'];

export function capLog(text) {
  const buf = Buffer.from(text, 'utf8');
  if (buf.length <= LOG_CAP) return text;
  return buf.subarray(0, LOG_CAP).toString('utf8').replace(/�+$/, '') + TRUNCATED;
}

/** Run argv without a shell. Returns { exitCode, durationMs, output, timedOut }. Never throws for command failure. */
export function executeCommand(projectDir, argv, timeoutMs = 600000) {
  if (!Array.isArray(argv) || !argv.length) throw new EngineError('USAGE', 'evidence run needs a command after --', 1);
  const started = Date.now();
  const r = spawnPortable(argv[0], argv.slice(1), { cwd: projectDir, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 });
  const timedOut = r.error?.code === 'ETIMEDOUT' || (r.signal && r.status === null);
  let output = `$ ${argv.join(' ')}\n${r.stdout || ''}${r.stderr ? `\n[stderr]\n${r.stderr}` : ''}`;
  if (r.error && !timedOut) output += `\n[anvilos: could not run command: ${r.error.code || r.error.message}]\n`;
  if (timedOut) output += `\n[anvilos: command timed out after ${timeoutMs} ms]\n`;
  return { exitCode: typeof r.status === 'number' ? r.status : -1, durationMs: Date.now() - started, output, timedOut: !!timedOut };
}

function checkRelated(state, ids) {
  for (const id of ids || []) {
    if (/^T-\d+$/.test(id) && !state.tasks.some(t => t.id === id)) throw new EngineError('NOT_FOUND', `task '${id}' not found`, 1);
    if (/^REQ-\d+$/.test(id) && !state.requirements.some(r => r.id === id)) throw new EngineError('NOT_FOUND', `requirement '${id}' not found`, 1);
  }
}

/**
 * Record an executed command (from executeCommand) as evidence. `fingerprintValue` is computed by the caller
 * before execution (files as tested). Writes the redacted, capped log via writeLog(relPath, text).
 */
export function recordRun(state, { argv, kind = 'command', task = null, requirements = [], gate = null, run, fingerprintValue = null, fingerprintGlobs = null, head = null, score = null, resultOverride = null }, ctx, writeLog) {
  if (!EXEC_KINDS.includes(kind)) throw new EngineError('USAGE', `--kind must be one of ${EXEC_KINDS.join(', ')}`, 1);
  const notReq = requirements.filter(r => !/^REQ-\d+$/.test(r));
  if (notReq.length) throw new EngineError('USAGE', `--req accepts requirement ids only (got ${notReq.join(', ')}); link tasks with --task so the evidence is fingerprinted`, 1);
  const relatesTo = [...(task ? [task] : []), ...requirements];
  checkRelated(state, relatesTo);
  const id = nextId(state.evidence, 'EV');
  const log = `evidence/${id}.log`;
  writeLog(log, capLog(redact(run.output)));
  const entry = {
    id, kind, command: argv.map(a => redact(a)), verificationKey: commandKey(argv.map(a => redact(a))), exitCode: run.exitCode, durationMs: run.durationMs,
    timedOut: run.timedOut, result: resultOverride || (run.exitCode === 0 ? 'executed-passed' : 'executed-failed'), log,
    producedBy: ctx.actor, gitHead: head, fingerprint: fingerprintValue, ...(fingerprintGlobs ? { fingerprintGlobs } : {}), relatesTo, at: ctx.now(),
  };
  if (gate) entry.gate = gate;
  if (score) entry.score = score;
  state.evidence.push(entry);
  if (task) findRecord(state.tasks, task, 'task').evidence.push(id);
  return entry;
}

/** Convenience used by the CLI: fingerprint, execute (outside any lock), then return data for recordRun. */
export function prepareRun(projectDir, task, argv, timeoutMs, kind = 'command', globsOverride = null) {
  // Task evidence covers the task's owned files; build/typecheck evidence covers the whole project.
  const globs = globsOverride || (task ? (task.ownedPaths.length ? task.ownedPaths : ['**']) : (['build', 'typecheck'].includes(kind) ? ['**'] : null));
  const fingerprintValue = globs ? fingerprint(projectDir, globs) : null;
  const head = gitHead(projectDir);
  const run = executeCommand(projectDir, argv, timeoutMs);
  return { run, fingerprintValue, fingerprintGlobs: globs, head };
}

/** Globs a review of these related ids covers: the union of their tasks' owned paths (whole project if any is empty or none given). */
export function reviewGlobs(state, relatesTo = []) {
  const tasks = relatesTo.filter(id => /^T-\d+$/.test(id)).map(id => state.tasks.find(t => t.id === id)).filter(Boolean);
  if (!tasks.length || tasks.some(t => !t.ownedPaths.length)) return ['**'];
  return [...new Set(tasks.flatMap(t => t.ownedPaths))];
}

function checkFinding(f, i) {
  if (!f || typeof f.title !== 'string') throw new EngineError('USAGE', `finding ${i + 1} needs a title`, 1);
  if (!SEVERITIES.includes(f.severity)) throw new EngineError('USAGE', `finding ${i + 1}: severity must be one of ${SEVERITIES.join(', ')}`, 1);
  if (!FINDING_STATUSES.includes(f.status ?? 'open')) throw new EngineError('USAGE', `finding ${i + 1}: status must be one of ${FINDING_STATUSES.join(', ')}`, 1);
}

export function recordEvidence(state, input, ctx) {
  const { kind, summary, producedBy, relatesTo = [], findings = [], result, gate = null, path: artifactPath, fingerprint: fp = null, fingerprintGlobs = null } = input || {};
  if (typeof result === 'string' && result.startsWith('executed')) throw refuse('RULE_EVIDENCE', 'executed results come only from `evidence run`; record the command there instead');
  if (!RECORD_KINDS.includes(kind)) throw new EngineError('USAGE', `evidence kind must be one of ${RECORD_KINDS.join(', ')} (commands use \`evidence run\`)`, 1);
  if (!summary || typeof summary !== 'string') throw new EngineError('USAGE', 'evidence needs a summary', 1);
  findings.forEach(checkFinding);
  checkRelated(state, relatesTo);
  const id = nextId(state.evidence, 'EV');
  if (kind === 'review' && result !== undefined && !REVIEW_RESULTS.includes(result)) throw new EngineError('USAGE', `review result must be one of ${REVIEW_RESULTS.join(', ')}`, 1);
  const defaults = { review: 'reviewed', written: 'written', 'not-applicable': 'not-applicable', manual: 'recorded', 'artifact-check': 'checked' };
  const entry = {
    id, kind, summary, result: result || defaults[kind], producedBy: producedBy || ctx.actor, relatesTo: [...relatesTo],
    findings: findings.map((f, i) => ({ id: `${id}-F${i + 1}`, status: 'open', ...f, id: `${id}-F${i + 1}` })), at: ctx.now(),
  };
  if (gate) entry.gate = gate;
  if (artifactPath) entry.path = artifactPath;
  if (fp) { entry.fingerprint = fp; entry.fingerprintGlobs = fingerprintGlobs || ['**']; }
  state.evidence.push(entry);
  for (const t of relatesTo.filter(x => /^T-\d+$/.test(x))) findRecord(state.tasks, t, 'task').evidence.push(id);
  return entry;
}

export function updateFinding(state, evId, findingId, status, note, ctx) {
  const ev = findRecord(state.evidence, evId, 'evidence');
  const f = (ev.findings || []).find(x => x.id === findingId);
  if (!f) throw new EngineError('NOT_FOUND', `finding '${findingId}' not found on ${evId}`, 1);
  if (!FINDING_STATUSES.includes(status)) throw new EngineError('USAGE', `status must be one of ${FINDING_STATUSES.join(', ')}`, 1);
  f.status = status;
  f.resolvedBy = ctx.actor;
  f.resolvedAt = ctx.now();
  if (note) f.note = note;
  return state;
}

export function addArtifact(state, input, ctx) {
  const { name, type, path: p, origin = ctx.actor, requirements = [], version = 1 } = input || {};
  if (!name || !p) throw new EngineError('USAGE', 'artifact needs name and path', 1);
  if (!ARTIFACT_TYPES.includes(type)) throw new EngineError('USAGE', `artifact type must be one of ${ARTIFACT_TYPES.join(', ')}`, 1);
  checkRelated(state, requirements);
  state.artifacts.push({ id: nextId(state.artifacts, 'ART'), name, type, version, path: p, origin, requirements: [...requirements], validation: 'unvalidated', approval: null, url: null, createdAt: ctx.now() });
  if (type === 'design-mockup' && !state.gates.includes('design')) state.gates.push('design');
  return state;
}

export function setArtifactUrl(state, id, url, ctx) {
  const a = findRecord(state.artifacts, id, 'artifact');
  if (!/^https?:\/\//.test(url)) throw new EngineError('USAGE', 'url must start with http:// or https://', 1);
  a.url = url;
  a.publishedAt = ctx.now();
  return state;
}

/** Latest executed evidence for a task's verification command. */
export function latestEvidenceFor(state, taskId, command) {
  const key = commandKey(command);
  for (let i = state.evidence.length - 1; i >= 0; i--) {
    const e = state.evidence[i];
    if (EXEC_KINDS.includes(e.kind) && e.verificationKey === key && (e.relatesTo || []).includes(taskId)) return e;
  }
  return null;
}
