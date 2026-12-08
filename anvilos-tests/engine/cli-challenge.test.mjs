import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, runEngine, readDelivery } from '../helpers/fixture.mjs';
import { requiredQualityGates, evaluateGate } from '../../plugins/anvilos-core/engine/lib/quality.mjs';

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
