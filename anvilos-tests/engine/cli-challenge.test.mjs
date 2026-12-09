import test from 'node:test';
import { writeFileSync } from 'node:fs';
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
    assert.match(r.stdout, /: over,/);
    assert.match(E(['status', '--brief']).stdout, /^Challenge: .* left · phase over/m);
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
