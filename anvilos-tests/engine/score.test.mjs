import test from 'node:test';
import assert from 'node:assert/strict';
import { parseScore, rankValue, bestScore } from '../../plugins/anvilos-core/engine/lib/score.mjs';

test('parseScore reads key=value, key: value and passed: a/b', () => {
  assert.deepEqual(parseScore('noise\nf1=0.81\n', { metric: 'f1' }), { value: 0.81, of: null });
  assert.deepEqual(parseScore('f1: 0.5', { metric: 'f1' }), { value: 0.5, of: null });
  assert.deepEqual(parseScore('passed: 7/10', { metric: 'passed' }), { value: 7, of: 10 });
  assert.equal(parseScore('xf1=0.9', { metric: 'f1' }), null);
});

test('parseScore uses the last match', () => {
  assert.deepEqual(parseScore('f1=0.1\nf1=0.2\nf1: 0.3\n', { metric: 'f1' }), { value: 0.3, of: null });
});

test('parseScore reads the last JSON line', () => {
  assert.deepEqual(parseScore('{"f1":0.4}\nlog\n{"f1": 0.7, "acc": 1}\n', { metric: 'f1' }), { value: 0.7, of: null });
});

test('parseScore with --pattern', () => {
  assert.deepEqual(parseScore('score is 12 of 20', { metric: 'x', pattern: 'is (\\d+) of (\\d+)' }), { value: 12, of: 20 });
  assert.deepEqual(parseScore('a 1\na 2', { metric: 'x', pattern: 'a (\\d+)' }), { value: 2, of: null });
});

test('parseScore returns null when absent', () => {
  assert.equal(parseScore('nothing here', { metric: 'f1' }), null);
  assert.equal(parseScore('{"acc":1}', { metric: 'f1' }), null);
});

const ev = (id, kind, score) => ({ id, kind, score });

test('bestScore uses direction and ratios', () => {
  const evidence = [
    ev('EV-001', 'score', { value: 0.5, of: null, parsed: true }),
    ev('EV-002', 'score', { value: 8, of: 10, parsed: true }),
    ev('EV-003', 'score', { parsed: false }),
  ];
  assert.equal(rankValue(evidence[1]), 0.8);
  assert.equal(bestScore({ challenge: { kind: 'prediction', direction: 'max' }, evidence }).id, 'EV-002');
  assert.equal(bestScore({ challenge: { kind: 'prediction', direction: 'min' }, evidence }).id, 'EV-001');
  assert.equal(bestScore({ challenge: { kind: 'prediction', direction: 'max' }, evidence: [] }), null);
});

test('manual scores rank only for system challenges', () => {
  const evidence = [ev('EV-001', 'score', { value: 1, of: null, parsed: true }), ev('EV-002', 'manual', { value: 9, of: null, manual: true })];
  assert.equal(bestScore({ challenge: { kind: 'prediction', direction: 'max' }, evidence }).id, 'EV-001');
  assert.equal(bestScore({ challenge: { kind: 'system', direction: 'max' }, evidence }).id, 'EV-002');
});
