import test from 'node:test';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fingerprint } from '../../plugins/anvilos-core/engine/lib/paths.mjs';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { requiredQualityGates, evaluateGate } from '../../plugins/anvilos-core/engine/lib/quality.mjs';
import { writeJson } from '../helpers/fixture.mjs';
import { status as statusView } from '../../plugins/anvilos-core/engine/lib/report.mjs';
import { deadlineNote } from '../../plugins/anvilos-core/engine/lib/challenge.mjs';

const START = ['challenge', 'start', 'Churn Prediction Cup', '--deadline', '+3h', '--kind', 'prediction', '--metric', 'f1', '--target', '0.8'];

function env() {
  const dir = makeRepo({ 'package.json': '{"name":"app"}' });
  const E = (args) => runEngine(args, { cwd: dir });
  return { dir, E, done: () => cleanup(dir) };
}

test('challenge start creates a small challenge delivery with only the scope gate and q01', () => {
  const { dir, E, done } = env();
  try {
    const r = E(START);
    assert.equal(r.status, 0, r.stderr);
    const st = E(['delivery', 'status', '--json']);
    assert.equal(st.status, 0, st.stderr);
    assert.equal(st.json.deliveryId, 'churn-prediction-cup');
    assert.equal(st.json.path, 'challenge');
    assert.equal(st.json.classification.size, 'small');
    assert.equal(st.json.classification.risk, 'low');
    assert.deepEqual(st.json.gates.map(g => g.gate), ['scope']);
    const s = readDelivery(dir, 'churn-prediction-cup');
    assert.deepEqual(s.gates, ['scope']);
    assert.deepEqual(s.contractDepth.required, ['q01']);
    assert.deepEqual(s.phases.map(p => p.id), ['00-intake', '06-implementation', '07-qa', '10-handoff']);
    assert.equal(s.requirements[0].id, 'REQ-001');
    assert.equal(s.requirements[0].text, 'Churn Prediction Cup');
    assert.equal(s.challenge.kind, 'prediction');
    assert.equal(s.challenge.metric, 'f1');
    assert.equal(s.challenge.direction, 'max');
    assert.equal(s.challenge.target, 0.8);
    assert.equal(s.challenge.startedAt, s.createdAt);
    assert.ok(Date.parse(s.challenge.deadline) > Date.parse(s.challenge.startedAt));
    assert.deepEqual(requiredQualityGates(s, null, {}), ['challenge-integrity']);
    const gate = evaluateGate(s, 'challenge-integrity', {});
    assert.equal(gate.status, 'BLOCKED');
    assert.match(gate.reasons.join(' '), /no honesty-guard scan recorded yet/);
    const cs = E(['challenge', 'status', '--json']);
    assert.equal(cs.json.clock.phase, 'explore');
  } finally { done(); }
});

test('challenge start honours --id and refuses a duplicate or bad input', () => {
  const { E, done } = env();
  try {
    assert.equal(E([...START, '--id', 'cup1']).status, 0);
    assert.equal(E([...START, '--id', 'cup1']).status, 2);
    assert.equal(E(['challenge', 'start', 'X', '--deadline', 'soon', '--kind', 'prediction', '--id', 'x']).status, 1);
    assert.equal(E(['challenge', 'start', 'X', '--deadline', '+1h', '--kind', 'nope', '--id', 'x']).status, 1);
  } finally { done(); }
});

test("challenge deadline needs the user's words and records history", () => {
  const { dir, E, done } = env();
  try {
    assert.equal(E(START).status, 0);
    const before = readDelivery(dir, 'churn-prediction-cup').challenge.deadline;
    const refused = E(['challenge', 'deadline', '+5h']);
    assert.equal(refused.status, 2);
    assert.match(refused.stderr, /statement/);
    assert.equal(readDelivery(dir, 'churn-prediction-cup').challenge.deadline, before);
    const ok = E(['challenge', 'deadline', '+5h', '--statement', 'they gave us two more hours']);
    assert.equal(ok.status, 0, ok.stderr);
    const c = readDelivery(dir, 'churn-prediction-cup').challenge;
    assert.notEqual(c.deadline, before);
    assert.equal(c.deadlineHistory.length, 1);
    assert.equal(c.deadlineHistory[0].from, before);
    assert.equal(c.deadlineHistory[0].to, c.deadline);
    assert.equal(c.deadlineHistory[0].statement, 'they gave us two more hours');
    assert.ok(c.deadlineHistory[0].at);
  } finally { done(); }
});

test('delivery init --type challenge is refused with a pointer to challenge start', () => {
  const { dir, E, done } = env();
  try {
    for (const args of [
      ['delivery', 'init', 'x', '--type', 'challenge', '--size', 'large'],
      ['delivery', 'classify', '--type', 'challenge', '--size', 'small'],
      ['delivery', 'import-workflow', 'v1', '--type', 'challenge', '--size', 'small'],
    ]) {
      const r = E(args);
      assert.equal(r.status, 1, args.join(' '));
      assert.match(r.stderr, /challenge start/, args.join(' '));
    }
    assert.throws(() => readDelivery(dir, 'x'));
  } finally { done(); }
});

function setClock(dir, id, startedAt, deadline) {
  const s = readDelivery(dir, id);
  s.challenge.startedAt = startedAt;
  s.challenge.deadline = deadline;
  writeJson(dir, `.anvilos/deliveries/${id}/delivery.json`, s);
}

test('status --brief shows time left, phase and submission state for a challenge', () => {
  const { E, done } = env();
  try {
    assert.equal(E([...START, '--target', '0.85', '--id', 'c1']).status, 0);
    const r = E(['status', '--brief']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^Challenge: .* left · phase explore · best none · target 0\.85 · submission none$/m);
  } finally { done(); }
});

test('entering secure without a submission adds a next action', () => {
  const { dir, E, done } = env();
  try {
    assert.equal(E([...START, '--id', 'c1']).status, 0);
    const s = readDelivery(dir, 'c1');
    s.challenge.startedAt = '2026-12-09T10:00:00.000Z';
    s.challenge.deadline = '2026-12-09T20:00:00.000Z';
    const view = statusView(s, { now: () => '2026-12-09T18:10:00.000Z' });
    assert.match(view.nextActions[0], /produce a checked submission from the best attempt/);
    assert.equal(s.nextActions.length, 0, 'not persisted');
    const early = statusView(s, { now: () => '2026-12-09T12:00:00.000Z' });
    assert.ok(!early.nextActions.some(a => /checked submission/.test(a)));
    s.challenge.submissions.push({ id: 'S-001' });
    assert.ok(!statusView(s, { now: () => '2026-12-09T18:10:00.000Z' }).nextActions.some(a => /checked submission/.test(a)));
  } finally { done(); }
});

test('task start of an analysis task in secure warns but succeeds', () => {
  const { dir, E, done } = env();
  try {
    assert.equal(E([...START, '--id', 'c1']).status, 0);
    const now = Date.now();
    setClock(dir, 'c1', new Date(now - 85 * 60000).toISOString(), new Date(now + 15 * 60000).toISOString());
    writeJson(dir, 't.json', { title: 'Explore more features', owner: 'x', kind: 'analysis', acceptance: ['a'], verification: [] });
    assert.equal(E(['task', 'add', '--input', 't.json']).status, 0);
    const r = E(['task', 'start', 'T-001']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /secure phase/);
    assert.equal(readDelivery(dir, 'c1').tasks[0].status, 'in_progress');
  } finally { done(); }
});

test('past the deadline, the clock says "deadline passed" and challenge status still works', () => {
  const { dir, E, done } = env();
  try {
    assert.equal(E([...START, '--id', 'c1']).status, 0);
    setClock(dir, 'c1', '2026-01-09T10:00:00.000Z', '2026-01-09T20:00:00.000Z');
    const s = readDelivery(dir, 'c1');
    assert.equal(deadlineNote(s, '2026-01-09T19:00:00.000Z'), null);
    assert.equal(deadlineNote(s, '2026-01-09T20:30:00.000Z'), 'deadline passed 2026-01-09T20:00:00.000Z');
    const r = E(['challenge', 'status']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /: over, deadline passed 2026-01-09T20:00:00\.000Z \(\d+h \d\dm ago\)/);
    assert.doesNotMatch(r.stdout, /-\d+h/);
    const brief = E(['status', '--brief']).stdout;
    assert.match(brief, /^Challenge: deadline passed 2026-01-09T20:00:00\.000Z \(\d+h \d\dm ago\) · phase over/m);
    assert.doesNotMatch(brief, /0h 00m left/);
    assert.match(brief, /^Next: Deadline passed: submit what matches the current files now .*or record extra time on the user's words/m);
    s.challenge.submissions.push({ id: 'S-001' });
    assert.ok(!statusView(s, { now: () => '2026-01-09T20:30:00.000Z' }).nextActions.some(a => /Deadline passed/.test(a)));
  } finally { done(); }
});

test('a submission whose file was overwritten no longer counts as current', () => {
  const { dir, E, done } = predEnv();
  try {
    writeOut(dir, GOOD);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.8')]).status, 0);
    assert.equal(E(['challenge', 'submit', 'out/pred.csv']).status, 0);
    const sub = readDelivery(dir, 'cup').challenge.submissions[0];
    assert.match(sub.sha256, /^[0-9a-f]{64}$/);
    assert.match(E(['status', '--brief']).stdout, /· submission S-001$/m);
    writeOut(dir, 'id,p\n1,0.5\n2,0.5\n');
    assert.match(E(['status', '--brief']).stdout, /· submission S-001 \(file changed since\)$/m);
    const s = readDelivery(dir, 'cup');
    s.challenge.startedAt = '2026-12-09T10:00:00.000Z';
    s.challenge.deadline = '2026-12-09T20:00:00.000Z';
    const view = statusView(s, { now: () => '2026-12-09T18:10:00.000Z', projectDir: dir });
    assert.equal(view.challenge.submitted, false);
    assert.match(view.nextActions[0], /produce a checked submission from the best attempt/);
    assert.equal(E(['challenge', 'report']).status, 0);
    const md = readFileSync(path.join(dir, '.anvilos', 'deliveries', 'cup', 'reports', 'challenge.md'), 'utf8');
    assert.match(md, /- S-001 `out\/pred\.csv` .*\(file changed since\)/);
    assert.match(md, /Current submission: S-001 \(file changed since\)/);
  } finally { done(); }
});

const SCORE_CMD = (line, code = 0) => ['node', '-e', `console.log(${JSON.stringify(line)});process.exit(${code})`];

test('score run counts a parsed score from a non-zero exit', () => {
  const { dir, E, done } = env();
  try {
    assert.equal(E(START).status, 0);
    const r = E(['score', 'run', '--json', '--', ...SCORE_CMD('f1=0.81', 1)]);
    assert.equal(r.status, 0, r.stderr);
    const ev = readDelivery(dir, 'churn-prediction-cup').evidence[0];
    assert.equal(ev.kind, 'score');
    assert.equal(ev.result, 'executed-passed');
    assert.equal(ev.exitCode, 1);
    assert.deepEqual(ev.score, { metric: 'f1', value: 0.81, of: null, parsed: true });
    const l = E(['score', 'list', '--json']);
    assert.equal(l.json.best, ev.id);
    assert.equal(E(['challenge', 'status', '--json']).status, 0);
  } finally { done(); }
});

test('score run without a parseable score is a failed score run', () => {
  const { dir, E, done } = env();
  try {
    assert.equal(E(START).status, 0);
    const r = E(['score', 'run', '--', ...SCORE_CMD('hello')]);
    assert.equal(r.status, 0, r.stderr);
    const ev = readDelivery(dir, 'churn-prediction-cup').evidence[0];
    assert.equal(ev.result, 'executed-failed');
    assert.deepEqual(ev.score, { metric: 'f1', parsed: false });
    assert.equal(E(['score', 'list', '--json']).json.best, null);
  } finally { done(); }
});

test('score run with no owned paths fingerprints **', () => {
  const { dir, E, done } = env();
  try {
    assert.equal(E([...START, '--output', 'out/pred.csv']).status, 0);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.5')]).status, 0);
    const ev = readDelivery(dir, 'churn-prediction-cup').evidence[0];
    assert.ok(ev.fingerprintGlobs.includes('**'));
    assert.ok(ev.fingerprintGlobs.includes('out/pred.csv'));
    assert.ok(ev.fingerprint);
  } finally { done(); }
});

test('score run refuses outside a challenge; score record stores a manual score', () => {
  const { dir, E, done } = env();
  try {
    assert.equal(E(['delivery', 'init', 'plain', '--type', 'feature', '--size', 'small']).status, 0);
    const r = E(['score', 'run', '--', ...SCORE_CMD('f1=1')]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /not a challenge/);
    assert.equal(E(START).status, 0);
    const rec = E(['score', 'record', '--value', '7', '--of', '10', '--note', 'leaderboard']);
    assert.equal(rec.status, 0, rec.stderr);
    const ev = readDelivery(dir, 'churn-prediction-cup').evidence[0];
    assert.equal(ev.kind, 'manual');
    assert.equal(ev.summary, 'leaderboard');
    assert.deepEqual(ev.score, { metric: 'f1', value: 7, of: 10, manual: true });
  } finally { done(); }
});

test('score run fingerprints the files the command produced', () => {
  const { dir, E, done } = env();
  try {
    assert.equal(E([...START, '--output', 'out/pred.csv']).status, 0);
    writeFileSync(path.join(dir, 'make.js'), "const fs = require('fs'); fs.mkdirSync('out', { recursive: true }); fs.writeFileSync('out/pred.csv', 'a,b\\n1,2\\n'); console.log('f1=0.8');");
    const cmd = ['node', 'make.js'];
    assert.equal(E(['score', 'run', '--', ...cmd]).status, 0);
    const ev = readDelivery(dir, 'churn-prediction-cup').evidence[0];
    assert.equal(ev.fingerprint, fingerprint(dir, ev.fingerprintGlobs));
    writeFileSync(path.join(dir, 'out', 'pred.csv'), 'edited\n');
    assert.notEqual(ev.fingerprint, fingerprint(dir, ev.fingerprintGlobs));
  } finally { done(); }
});

test('score record stores a fingerprint of the current files', () => {
  const { dir, E, done } = env();
  try {
    assert.equal(E([...START, '--output', 'out/pred.csv']).status, 0);
    assert.equal(E(['score', 'record', '--value', '1', '--note', 'lb']).status, 0);
    const ev = readDelivery(dir, 'churn-prediction-cup').evidence[0];
    assert.ok(ev.fingerprintGlobs.includes('**') && ev.fingerprintGlobs.includes('out/pred.csv'));
    assert.equal(ev.fingerprint, fingerprint(dir, ev.fingerprintGlobs));
    writeFileSync(path.join(dir, 'changed.txt'), 'x');
    assert.notEqual(ev.fingerprint, fingerprint(dir, ev.fingerprintGlobs));
  } finally { done(); }
});

// --- submit and report ---

const SAMPLE = 'id,p\n1,0\n2,0\n';
const GOOD = 'id,p\n1,0.2\n2,0.9\n';
const PRED = ['challenge', 'start', 'Cup', '--deadline', '+3h', '--kind', 'prediction', '--metric', 'f1', '--sample', 'sample.csv', '--output', 'out/pred.csv', '--id', 'cup'];

function approveScope(dir, id = 'cup') {
  const s = readDelivery(dir, id);
  s.approvals.push({ id: 'APR-001', gate: 'scope', decision: 'approved', statement: 'yes', scopeVersion: s.scope.currentVersion, planVersion: s.planVersion, recordedBy: 'test', at: s.createdAt, stale: false });
  writeJson(dir, `.anvilos/deliveries/${id}/delivery.json`, s);
}

function predEnv(over = {}) {
  const e = env();
  writeFileSync(path.join(e.dir, 'sample.csv'), SAMPLE);
  assert.equal(e.E([...PRED, ...(over.args || [])]).status, 0);
  if (over.approve !== false) approveScope(e.dir);
  return e;
}

function writeOut(dir, text) {
  mkdirSync(path.join(dir, 'out'), { recursive: true });
  writeFileSync(path.join(dir, 'out', 'pred.csv'), text);
}

test('submit refuses before scope approval', () => {
  const { dir, E, done } = predEnv({ approve: false });
  try {
    writeOut(dir, GOOD);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.8')]).status, 0);
    const r = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /scope/);
    assert.equal(readDelivery(dir, 'cup').challenge.submissions.length, 0);
  } finally { done(); }
});

test('submit refuses a malformed predictions file', () => {
  const { dir, E, done } = predEnv();
  try {
    writeOut(dir, 'id,p\n1,0.2\n');
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.8')]).status, 0);
    const r = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(r.status, 2);
    assert.match(r.stderr + r.stdout, /does not conform|row/);
    const s = readDelivery(dir, 'cup');
    assert.equal(s.challenge.submissions.length, 0);
    assert.ok(s.evidence.some(e => e.submissionCheck && e.submissionCheck.ok === false));
  } finally { done(); }
});

test('submit refuses when files changed since the last score run', () => {
  const { dir, E, done } = predEnv();
  try {
    writeOut(dir, GOOD);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.8')]).status, 0);
    writeOut(dir, 'id,p\n1,0.3\n2,0.9\n');
    const r = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /no score run matches the current files; run `score run` again/);
    assert.equal(readDelivery(dir, 'cup').challenge.submissions.length, 0);
  } finally { done(); }
});

test('submit attaches a non-best matching attempt and labels it', () => {
  const { dir, E, done } = predEnv();
  try {
    writeOut(dir, GOOD);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.83')]).status, 0);
    writeOut(dir, 'id,p\n1,0.3\n2,0.9\n');
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.81')]).status, 0);
    const r = E(['challenge', 'submit', 'out/pred.csv', '--json']);
    assert.equal(r.status, 0, r.stderr);
    const s = readDelivery(dir, 'cup');
    const sub = s.challenge.submissions[0];
    assert.equal(sub.id, 'S-001');
    assert.equal(sub.file, 'out/pred.csv');
    assert.equal(sub.evidence, 'EV-002');
    assert.equal(sub.best, false);
    assert.ok(sub.at);
    assert.ok(s.artifacts.some(a => a.type === 'other' && a.path === 'out/pred.csv'));
    const human = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(human.status, 0, human.stderr);
    assert.match(human.stdout, /Submitted S-002 \(score 0\.81, best 0\.83 from EV-001\)/);
    writeOut(dir, GOOD);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.9')]).status, 0);
    assert.match(E(['challenge', 'submit', 'out/pred.csv']).stdout, /\(score 0\.9, best\)/);
    assert.equal(readDelivery(dir, 'cup').challenge.submissions.at(-1).best, true);
  } finally { done(); }
});

test('submit refuses when the output file is missing or is not the configured output', () => {
  const { dir, E, done } = predEnv();
  try {
    const r = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /output file not found: out\/pred\.csv/);
    writeOut(dir, GOOD);
    writeFileSync(path.join(dir, 'other.csv'), GOOD);
    const o = E(['challenge', 'submit', 'other.csv']);
    assert.equal(o.status, 2);
    assert.match(o.stderr, /submit the configured output file out\/pred\.csv/);
    assert.equal(E(['challenge', 'submit', 'out/pred.csv']).status, 2);
  } finally { done(); }
});

test('submit refuses outside a challenge', () => {
  const { E, done } = env();
  try {
    assert.equal(E(['delivery', 'init', 'plain', '--type', 'feature', '--size', 'small']).status, 0);
    assert.equal(E(['challenge', 'submit', 'x.csv']).status, 2);
  } finally { done(); }
});

test('algorithmic submit needs a current passed run', () => {
  const { dir, E, done } = env();
  try {
    assert.equal(E(['challenge', 'start', 'Algo', '--deadline', '+3h', '--kind', 'algorithmic', '--metric', 'passed', '--output', 'sol.py', '--id', 'algo']).status, 0);
    approveScope(dir, 'algo');
    writeFileSync(path.join(dir, 'sol.py'), 'print(1)\n');
    assert.equal(E(['challenge', 'submit', 'sol.py']).status, 2);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('passed: 37/40')]).status, 0);
    writeFileSync(path.join(dir, 'sol.py'), 'print(2)\n');
    const stale = E(['challenge', 'submit', 'sol.py']);
    assert.equal(stale.status, 2);
    assert.match(stale.stderr, /no score run matches the current files/);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('passed: 38/40')]).status, 0);
    const ok = E(['challenge', 'submit', 'sol.py']);
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /Submitted S-001 \(score 38\/40, best\)/);
  } finally { done(); }
});

test('system submit needs a manual score after the last change', () => {
  const { dir, E, done } = env();
  try {
    assert.equal(E(['challenge', 'start', 'Sys', '--deadline', '+3h', '--kind', 'system', '--metric', 'checklist', '--id', 'sys']).status, 0);
    approveScope(dir, 'sys');
    writeFileSync(path.join(dir, 'app.js'), 'a\n');
    assert.equal(E(['challenge', 'submit', 'app.js']).status, 2);
    assert.equal(E(['score', 'record', '--value', '8', '--of', '10', '--note', 'demo checklist']).status, 0);
    writeFileSync(path.join(dir, 'app.js'), 'b\n');
    assert.equal(E(['challenge', 'submit', 'app.js']).status, 2);
    assert.equal(E(['score', 'record', '--value', '9', '--of', '10', '--note', 'demo checklist again']).status, 0);
    const ok = E(['challenge', 'submit', 'app.js']);
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /Submitted S-001/);
    assert.match(ok.stdout, /isn't tied to the score/);
  } finally { done(); }
});

test('submit refuses on an unwaived guard block', () => {
  const { dir, E, done } = predEnv({ args: ['--hidden', 'grader/labels.csv'] });
  try {
    writeFileSync(path.join(dir, 'grader-labels.txt'), '');
    mkdirSync(path.join(dir, 'grader'), { recursive: true });
    writeFileSync(path.join(dir, 'grader', 'labels.csv'), 'id,p\n1,1\n2,0\n');
    writeFileSync(path.join(dir, 'main.py'), 'import pandas as pd\ny = pd.read_csv("grader/labels.csv")\n');
    writeOut(dir, GOOD);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.8')]).status, 0);
    const r = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /honesty guard/i);
    assert.equal(readDelivery(dir, 'cup').challenge.submissions.length, 0);
  } finally { done(); }
});

test('report lists the score timeline and the submitted attempt', () => {
  const { dir, E, done } = predEnv();
  try {
    writeOut(dir, GOOD);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.83')]).status, 0);
    writeOut(dir, 'id,p\n1,0.3\n2,0.9\n');
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.5')]).status, 0);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.81')]).status, 0);
    assert.equal(E(['challenge', 'submit', 'out/pred.csv']).status, 0);
    assert.equal(E(['challenge', 'deadline', '+5h', '--statement', 'extra time']).status, 0);
    const r = E(['challenge', 'report']);
    assert.equal(r.status, 0, r.stderr);
    const md = readFileSync(path.join(dir, '.anvilos', 'deliveries', 'cup', 'reports', 'challenge.md'), 'utf8');
    assert.match(md, /# Challenge report: Cup/);
    assert.match(md, /EV-001 .*0\.83.*best/);
    assert.match(md, /EV-002 .*0\.5/);
    assert.match(md, /EV-003 .*0\.81/);
    assert.match(md, /Dropped attempts[\s\S]*EV-002/);
    assert.match(md, /S-001 .*EV-003.*not the best/);
    assert.match(md, /extra time/);
    assert.match(md, /Guard/);
    assert.equal(E(['challenge', 'report']).status, 0);
    assert.equal(readFileSync(path.join(dir, '.anvilos', 'deliveries', 'cup', 'reports', 'challenge.md'), 'utf8').length > 0, true);
  } finally { done(); }
});

test('submit refuses when a gitignored output changed after the score run', () => {
  const dir = makeRepo({ 'package.json': '{"name":"app"}', '.gitignore': 'out/\n', 'sample.csv': SAMPLE });
  const E = (args) => runEngine(args, { cwd: dir });
  try {
    assert.equal(E(PRED).status, 0);
    approveScope(dir);
    writeFileSync(path.join(dir, 'make.js'), "const fs = require('fs'); fs.mkdirSync('out', { recursive: true }); fs.writeFileSync('out/pred.csv', 'id,p\\n1,0.2\\n2,0.9\\n'); console.log('f1=0.8');");
    assert.equal(E(['score', 'run', '--', 'node', 'make.js']).status, 0);
    assert.equal(E(['challenge', 'submit', 'out/pred.csv']).status, 0);
    writeOut(dir, 'id,p\n1,0.7\n2,0.1\n');
    const r = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /no score run matches the current files; run `score run` again/);
    assert.equal(readDelivery(dir, 'cup').challenge.submissions.length, 1);
  } finally { cleanup(dir); }
});

// --- final review fixes ---

test('a source file the guard skips is a warning in the gate, the submit message and the report', () => {
  const { dir, E, done } = predEnv();
  try {
    writeFileSync(path.join(dir, 'big.py'), 'x = 1\n'.repeat(200000));
    writeOut(dir, GOOD);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.8')]).status, 0);
    const g = E(['challenge', 'guard']);
    assert.equal(g.status, 0, g.stderr);
    assert.match(g.stdout, /warn {2}not-scanned big\.py:1/);
    const gate = evaluateGate(readDelivery(dir, 'cup'), 'challenge-integrity', { projectDir: dir });
    assert.equal(gate.status, 'PASS WITH WARNINGS');
    assert.match(gate.reasons.join('\n'), /not-scanned in big\.py:1: not scanned \(over 1 MB\)/);
    const s = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(s.status, 0, s.stderr);
    assert.match(s.stdout, /Not scanned by the honesty guard: big\.py \(over 1 MB\)/);
    assert.equal(E(['challenge', 'report']).status, 0);
    assert.match(readFileSync(path.join(dir, '.anvilos', 'deliveries', 'cup', 'reports', 'challenge.md'), 'utf8'), /warn not-scanned big\.py:1/);
  } finally { done(); }
});

test('the score command is shown at submit and in the report; a run that did not write the output is noted', () => {
  const { dir, E, done } = predEnv();
  try {
    writeFileSync(path.join(dir, 'make.js'), "const fs = require('fs'); fs.mkdirSync('out', { recursive: true }); fs.writeFileSync('out/pred.csv', 'id,p\\n1,0.2\\n2,0.9\\n'); console.log('f1=0.8');");
    assert.equal(E(['score', 'run', '--', 'node', 'make.js']).status, 0);
    const ev1 = readDelivery(dir, 'cup').evidence[0];
    assert.equal(ev1.outputWritten, true);
    const s1 = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(s1.status, 0, s1.stderr);
    assert.match(s1.stdout, /Score from EV-001: `node make\.js`/);
    assert.doesNotMatch(s1.stdout, /did not write/);
    // hand-edited output, then a "score" that no project file produced
    writeOut(dir, 'id,p\n1,1\n2,1\n');
    assert.equal(E(['score', 'run', '--', 'node', '-e', 'console.log("f1: 0.99 | ok")']).status, 0);
    const ev2 = readDelivery(dir, 'cup').evidence.filter(e => e.kind === 'score').at(-1);
    assert.equal(ev2.outputWritten, false);
    const s2 = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(s2.status, 0, s2.stderr);
    assert.ok(s2.stdout.includes(`Score from ${ev2.id}: \`node -e console.log("f1: 0.99 | ok")\``), s2.stdout);
    assert.ok(s2.stdout.includes(`score run ${ev2.id} did not write out/pred.csv`), s2.stdout);
    assert.equal(E(['challenge', 'report']).status, 0);
    const md = readFileSync(path.join(dir, '.anvilos', 'deliveries', 'cup', 'reports', 'challenge.md'), 'utf8');
    assert.match(md, /\| Attempt \| Time \| Score \| Command \| Task \| Exit \| Marker \|/);
    assert.match(md, /\| EV-001 \| .* \| 0\.8 \| `node make\.js` \|/);
    assert.ok(md.includes(`| ${ev2.id} | ${ev2.at} | 0.99 | \`node -e console.log("f1: 0.99 \\| ok")\` |`), md);
    assert.match(md, new RegExp(`\\| ${ev2.id} \\|.*output not written`));
    assert.ok(md.includes(`${ev2.id} did not write the configured output out/pred.csv`), md);
  } finally { done(); }
});

test('metrics: prediction needs --metric, algorithmic defaults to passed, system records manual scores without one', () => {
  const { dir, E, done } = env();
  try {
    const p = E(['challenge', 'start', 'P', '--deadline', '+3h', '--kind', 'prediction', '--id', 'p']);
    assert.equal(p.status, 1);
    assert.match(p.stderr, /--metric/);
    assert.equal(E(['challenge', 'start', 'A', '--deadline', '+3h', '--kind', 'algorithmic', '--id', 'a']).status, 0);
    assert.equal(readDelivery(dir, 'a').challenge.metric, 'passed');
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('passed: 7/10')]).status, 0);
    assert.deepEqual(readDelivery(dir, 'a').evidence[0].score, { metric: 'passed', value: 7, of: 10, parsed: true });
    assert.equal(E(['challenge', 'start', 'S', '--deadline', '+3h', '--kind', 'system', '--id', 's']).status, 0);
    const rec = E(['score', 'record', '--value', '8', '--of', '10', '--note', 'demo checklist']);
    assert.equal(rec.status, 0, rec.stderr);
    assert.match(rec.stdout, /: manual score 8\/10$/m);
    assert.doesNotMatch(rec.stdout, /null/);
    assert.doesNotMatch(E(['score', 'list']).stdout, /null/);
    const run = E(['score', 'run', '--', ...SCORE_CMD('score=3')]);
    assert.equal(run.status, 1);
    assert.match(run.stderr, /no metric configured; start the challenge with --metric or pass --pattern/);
    assert.equal(readDelivery(dir, 's').evidence.length, 1, 'nothing ran or was recorded');
    assert.equal(E(['score', 'run', '--pattern', 'score=(\\d+)', '--', ...SCORE_CMD('score=3')]).status, 0);
    assert.equal(readDelivery(dir, 's').evidence[1].score.value, 3);
  } finally { done(); }
});

test('a submission tied with the best is labelled the best', () => {
  const { dir, E, done } = predEnv();
  try {
    writeOut(dir, GOOD);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.8')]).status, 0);
    writeOut(dir, 'id,p\n1,0.3\n2,0.9\n');
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1: 4/5')]).status, 0);
    const r = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /\(score 4\/5, best\)/);
    assert.equal(readDelivery(dir, 'cup').challenge.submissions[0].best, true);
    assert.equal(E(['challenge', 'report']).status, 0);
    assert.match(readFileSync(path.join(dir, '.anvilos', 'deliveries', 'cup', 'reports', 'challenge.md'), 'utf8'), /Current submission: S-001, the best attempt\./);
  } finally { done(); }
});

test('a refused submit is logged as challenge.submit-refused with the reason', () => {
  const { dir, E, done } = predEnv();
  try {
    writeOut(dir, GOOD);
    const r = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(r.status, 2);
    const h = readDelivery(dir, 'cup').history;
    assert.ok(!h.some(x => x.event === 'challenge.submit'), JSON.stringify(h.slice(-3)));
    const refused = h.findLast(x => x.event === 'challenge.submit-refused');
    assert.ok(refused, JSON.stringify(h.slice(-3)));
    assert.match(refused.note, /no score run matches the current files/);
  } finally { done(); }
});

test('challenge start refuses a deadline that is not in the future', () => {
  const { dir, E, done } = env();
  try {
    const r = E(['challenge', 'start', 'Late', '--deadline', '2020-01-01T00:00:00Z', '--kind', 'algorithmic', '--id', 'late']);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /deadline 2020-01-01T00:00:00\.000Z is not in the future/);
    assert.equal(E(['challenge', 'start', 'Now', '--deadline', '+0m', '--kind', 'algorithmic', '--id', 'now']).status, 1);
    assert.throws(() => readDelivery(dir, 'late'));
    assert.equal(E(['challenge', 'start', 'Ok', '--deadline', '+1h', '--kind', 'algorithmic', '--id', 'ok']).status, 0);
  } finally { done(); }
});

test('submit refuses when no scope gate is found', () => {
  const { dir, E, done } = predEnv({ approve: false });
  try {
    const s = readDelivery(dir, 'cup');
    s.gates = [];
    writeJson(dir, '.anvilos/deliveries/cup/delivery.json', s);
    writeOut(dir, GOOD);
    assert.equal(E(['score', 'run', '--', ...SCORE_CMD('f1=0.8')]).status, 0);
    const r = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(r.status, 2, r.stdout);
    assert.match(r.stderr, /no scope gate/);
    assert.equal(readDelivery(dir, 'cup').challenge.submissions.length, 0);
  } finally { done(); }
});

test('a score run goes stale when code outside the task\'s owned paths changes', () => {
  const { dir, E, done } = predEnv();
  try {
    writeOut(dir, GOOD);
    writeJson(dir, 't.json', { title: 'Model A', owner: 'x', kind: 'analysis', ownedPaths: ['src/a/**'], acceptance: ['a'], verification: [] });
    assert.equal(E(['task', 'add', '--input', 't.json']).status, 0);
    writeFileSync(path.join(dir, 'x.js'), '');
    mkdirSync(path.join(dir, 'src', 'b'), { recursive: true });
    writeFileSync(path.join(dir, 'src', 'b', 'x.js'), 'one\n');
    assert.equal(E(['score', 'run', '--task', 'T-001', '--', ...SCORE_CMD('f1=0.8')]).status, 0);
    const ev = readDelivery(dir, 'cup').evidence[0];
    assert.ok(ev.fingerprintGlobs.includes('**'));
    writeFileSync(path.join(dir, 'src', 'b', 'x.js'), 'two\n');
    const r = E(['challenge', 'submit', 'out/pred.csv']);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /no score run matches the current files/);
  } finally { done(); }
});
