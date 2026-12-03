// Evidence Registry & Artifact Management (spec §15, §32). Executed results come only from executeCommand.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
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
export const EXEC_KINDS = ['test', 'build', 'lint', 'typecheck', 'command', 'scan'];
export const RECORD_KINDS = ['review', 'manual', 'written', 'not-applicable', 'artifact-check'];
export const ARTIFACT_TYPES = ['design-mockup', 'design-spec', 'requirements-spec', 'architecture', 'adr', 'api-spec', 'test-report', 'security-report', 'release-report', 'retrospective', 'board', 'discovery-report', 'other'];
const SEVERITIES = ['critical', 'high', 'medium', 'low', 'info'];
const FINDING_STATUSES = ['open', 'accepted', 'resolved', 'false-positive'];
const CMD_META = /["%^&|<>!]/;

export function capLog(text) {
  const buf = Buffer.from(text, 'utf8');
  if (buf.length <= LOG_CAP) return text;
  return buf.subarray(0, LOG_CAP).toString('utf8').replace(/�+$/, '') + TRUNCATED;
}

/** On Windows, resolve a bare command through PATH/PATHEXT so .cmd shims (npm, npx, pnpm…) can run. */
function resolveWindows(cmd) {
  if (process.platform !== 'win32' || /[\\/]/.test(cmd) || path.extname(cmd)) return cmd;
  const exts = (process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean);
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    for (const ext of exts) {
      const p = path.join(dir, cmd + ext.toLowerCase());
      if (existsSync(p)) return p;
    }
  }
  return cmd;
}

/** Run argv without a shell. Returns { exitCode, durationMs, output, timedOut }. Never throws for command failure. */
export function executeCommand(projectDir, argv, timeoutMs = 600000) {
  if (!Array.isArray(argv) || !argv.length) throw new EngineError('USAGE', 'evidence run needs a command after --', 1);
  const started = Date.now();
  let bin = resolveWindows(argv[0]);
  let args = argv.slice(1);
  let opts = { cwd: projectDir, encoding: 'utf8', shell: false, windowsHide: true, timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 };
  if (process.platform === 'win32' && /\.(cmd|bat)$/i.test(bin)) {
    // Node refuses to spawn .cmd/.bat without a shell. Invoke cmd.exe explicitly, refusing shell metacharacters.
    const all = [bin, ...args];
    const bad = all.find(a => CMD_META.test(a));
    if (bad) throw new EngineError('USAGE', `argument ${JSON.stringify(bad)} contains characters cmd.exe would interpret; run the underlying node script directly instead`, 1);
    const line = all.map(a => (/[\s]/.test(a) ? `"${a}"` : a)).join(' ');
    args = ['/d', '/s', '/c', `"${line}"`];
    bin = process.env.ComSpec || 'cmd.exe';
    opts = { ...opts, windowsVerbatimArguments: true };
  }
  const r = spawnSync(bin, args, opts);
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
export function recordRun(state, { argv, kind = 'command', task = null, requirements = [], gate = null, run, fingerprintValue = null, head = null }, ctx, writeLog) {
  if (!EXEC_KINDS.includes(kind)) throw new EngineError('USAGE', `--kind must be one of ${EXEC_KINDS.join(', ')}`, 1);
  const relatesTo = [...(task ? [task] : []), ...requirements];
  checkRelated(state, relatesTo);
  const id = nextId(state.evidence, 'EV');
  const log = `evidence/${id}.log`;
  writeLog(log, capLog(redact(run.output)));
  const entry = {
    id, kind, command: argv.map(a => redact(a)), verificationKey: commandKey(argv.map(a => redact(a))), exitCode: run.exitCode, durationMs: run.durationMs,
    timedOut: run.timedOut, result: run.exitCode === 0 ? 'executed-passed' : 'executed-failed', log,
    producedBy: ctx.actor, gitHead: head, fingerprint: fingerprintValue, relatesTo, at: ctx.now(),
  };
  if (gate) entry.gate = gate;
  state.evidence.push(entry);
  if (task) findRecord(state.tasks, task, 'task').evidence.push(id);
  return entry;
}

/** Convenience used by the CLI: fingerprint, execute (outside any lock), then return data for recordRun. */
export function prepareRun(projectDir, task, argv, timeoutMs) {
  const globs = task ? (task.ownedPaths.length ? task.ownedPaths : ['**']) : null;
  const fingerprintValue = globs ? fingerprint(projectDir, globs) : null;
  const head = gitHead(projectDir);
  const run = executeCommand(projectDir, argv, timeoutMs);
  return { run, fingerprintValue, head };
}

function checkFinding(f, i) {
  if (!f || typeof f.title !== 'string') throw new EngineError('USAGE', `finding ${i + 1} needs a title`, 1);
  if (!SEVERITIES.includes(f.severity)) throw new EngineError('USAGE', `finding ${i + 1}: severity must be one of ${SEVERITIES.join(', ')}`, 1);
  if (!FINDING_STATUSES.includes(f.status ?? 'open')) throw new EngineError('USAGE', `finding ${i + 1}: status must be one of ${FINDING_STATUSES.join(', ')}`, 1);
}

export function recordEvidence(state, input, ctx) {
  const { kind, summary, producedBy, relatesTo = [], findings = [], result, gate = null, path: artifactPath } = input || {};
  if (typeof result === 'string' && result.startsWith('executed')) throw refuse('RULE_EVIDENCE', 'executed results come only from `evidence run`; record the command there instead');
  if (!RECORD_KINDS.includes(kind)) throw new EngineError('USAGE', `evidence kind must be one of ${RECORD_KINDS.join(', ')} (commands use \`evidence run\`)`, 1);
  if (!summary || typeof summary !== 'string') throw new EngineError('USAGE', 'evidence needs a summary', 1);
  findings.forEach(checkFinding);
  checkRelated(state, relatesTo);
  const id = nextId(state.evidence, 'EV');
  const defaults = { review: 'reviewed', written: 'written', 'not-applicable': 'not-applicable', manual: 'recorded', 'artifact-check': 'checked' };
  const entry = {
    id, kind, summary, result: result || defaults[kind], producedBy: producedBy || ctx.actor, relatesTo: [...relatesTo],
    findings: findings.map((f, i) => ({ id: `${id}-F${i + 1}`, status: 'open', ...f, id: `${id}-F${i + 1}` })), at: ctx.now(),
  };
  if (gate) entry.gate = gate;
  if (artifactPath) entry.path = artifactPath;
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
