// Challenge report: plain Markdown with deterministic ordering (design: docs/superpowers/specs/2026-12-09-challenge-mode-design.md).
import { bestScore } from './score.mjs';
import { clockPhase, fmtLeft, submissionChanged } from './challenge.mjs';
import { latestGuardScan, liveWaiver } from './challenge-guard.mjs';

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

export function scoreText(e) {
  if (!e.score || e.score.parsed === false) return 'no score';
  return e.score.of ? `${e.score.value}/${e.score.of}` : String(e.score.value);
}

/** Where a score came from: the recorded command of a score run (recorded, not verified), or the note of a manual record. */
export function commandText(e) {
  if (Array.isArray(e.command) && e.command.length) return `\`${e.command.join(' ')}\``;
  return e.score?.manual ? `manual record ("${e.summary ?? ''}")` : '-';
}

/** The score evidence attached to a submission is the one that matches current files; "best" is the challenge best. */
export function renderChallengeReport(state, nowIso, projectDir = null) {
  const c = state.challenge;
  const best = bestScore(state);
  const scores = state.evidence.filter(e => e.score);
  const submitted = new Set(c.submissions.map(s => s.evidence));
  const L = [];
  L.push(`# Challenge report: ${state.title}`, '', `Delivery ${state.deliveryId}`, '');

  L.push('## Settings', '');
  L.push(`- Kind: ${c.kind}`, `- Metric: ${c.metric ?? 'none'} (${c.direction})`, `- Target: ${c.target ?? 'none'}`);
  L.push(`- Sample: ${c.sample ?? 'none'}`, `- Output: ${c.output ?? 'none'}`);
  for (const [label, list] of [['Hidden', c.hidden], ['Expected', c.expected], ['Test data', c.testData]]) L.push(`- ${label}: ${list.length ? list.join(', ') : 'none'}`);
  L.push('');

  L.push('## Approach', '');
  const tasks = state.tasks.filter(t => t.status !== 'cancelled');
  if (!tasks.length) L.push('No tasks recorded.');
  for (const t of tasks) L.push(`- ${t.id} ${cell(t.title)} (${t.status})${t.purpose ? `: ${cell(t.purpose)}` : ''}`);
  L.push('');

  L.push('## Score timeline', '');
  if (!scores.length) L.push('No score attempts.');
  else {
    L.push('| Attempt | Time | Score | Command | Task | Exit | Marker |', '|---|---|---|---|---|---|---|');
    for (const e of scores) {
      const task = e.task ?? (e.relatesTo || []).find(x => /^T-\d+$/.test(x)) ?? '-';
      const marks = [best?.id === e.id ? 'best' : null, e.score.manual ? 'manual' : null, submitted.has(e.id) ? 'submitted' : null, e.outputWritten === false ? 'output not written' : null].filter(Boolean).join(', ');
      L.push(`| ${e.id} | ${e.at} | ${scoreText(e)} | ${cell(commandText(e))} | ${task} | ${e.exitCode ?? '-'} | ${marks} |`);
    }
    const unwritten = scores.filter(e => e.outputWritten === false);
    if (unwritten.length) L.push('', ...unwritten.map(e => `- ${e.id} did not write the configured output ${c.output}: its score may not describe that file.`));
    L.push('', 'Commands are recorded as run, not verified: Anvilos does not check that a command computes the metric honestly.');
  }
  L.push('');

  L.push('## Dropped attempts', '');
  const dropped = scores.filter(e => !submitted.has(e.id) && best?.id !== e.id);
  if (!dropped.length) L.push('None.');
  for (const e of dropped) L.push(`- ${e.id} ${scoreText(e)}${e.score.manual ? ' (manual)' : ''}`);
  L.push('');

  L.push('## Guard findings and waivers', '');
  const scan = latestGuardScan(state);
  if (!scan) L.push('No guard scan recorded.');
  else {
    L.push(`Latest scan ${scan.id}: ${scan.summary}.`);
    const cache = new Map();
    for (const f of scan.findings) {
      const waived = f.guardSeverity === 'block' && projectDir && liveWaiver(c, f, projectDir, cache);
      L.push(`- ${f.guardId} ${f.guardSeverity === 'block' ? 'block' : 'warn'} ${f.rule} ${f.file}:${f.line} ${cell(f.detail)}${waived ? ' [waived]' : ''}`);
    }
  }
  L.push('');
  if (!c.waivers.length) L.push('No waivers.');
  else {
    L.push('Waivers:');
    for (const w of c.waivers) L.push(`- ${w.rule} in ${w.file} (${cell(w.match)}) at ${w.at}: "${cell(w.statement)}"`);
  }
  L.push('');

  L.push('## Submissions', '');
  if (!c.submissions.length) L.push('No submission yet.');
  const changed = (s) => (submissionChanged(s, projectDir) ? ' (file changed since)' : '');
  for (const s of c.submissions) {
    const e = state.evidence.find(x => x.id === s.evidence);
    L.push(`- ${s.id} \`${s.file}\` at ${s.at}: ${s.evidence} score ${e ? scoreText(e) : '?'}; ${s.best ? 'the best attempt' : `not the best${best ? ` (best is ${best.id}, ${scoreText(best)})` : ''}`}${changed(s)}`);
  }
  const last = c.submissions.at(-1);
  L.push('', last ? `Current submission: ${last.id}${changed(last)}, ${last.best ? 'the best attempt' : 'not the best attempt'}.` : 'Current submission: none.', '');

  L.push('## Time', '');
  const { msLeft } = clockPhase(c, nowIso);
  const used = Math.max(0, new Date(last ? last.at : nowIso).getTime() - new Date(c.startedAt).getTime());
  L.push(`- Started: ${c.startedAt}`, `- Deadline: ${c.deadline}`);
  L.push(`- Time used${last ? ' until the current submission' : ''}: ${fmtLeft(used)}`);
  L.push(msLeft < 0 ? `- The deadline passed ${fmtLeft(-msLeft)} ago.` : `- Time left: ${fmtLeft(msLeft)}`);
  if (c.deadlineHistory.length) {
    L.push('- Deadline history:');
    for (const h of c.deadlineHistory) L.push(`  - ${h.at}: ${h.from} to ${h.to}: "${cell(h.statement)}"`);
  }
  L.push('');
  return L.join('\n');
}
