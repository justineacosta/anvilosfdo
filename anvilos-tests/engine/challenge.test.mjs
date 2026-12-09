import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDeadline, clockPhase } from '../../plugins/anvilos-core/engine/lib/challenge.mjs';

const NOW = '2026-12-09T10:00:00.000Z';

test('parseDeadline accepts +3h, +45m and ISO with offset', () => {
  assert.equal(parseDeadline('+3h', NOW), '2026-12-09T13:00:00.000Z');
  assert.equal(parseDeadline('+45m', NOW), '2026-12-09T10:45:00.000Z');
  assert.equal(parseDeadline('2026-12-09T18:00:00+02:00', NOW), '2026-12-09T16:00:00.000Z');
  assert.equal(parseDeadline('2026-12-09T18:00:00Z', NOW), '2026-12-09T18:00:00.000Z');
});

test('parseDeadline treats offset-less times as local', () => {
  assert.equal(parseDeadline('2026-12-10T18:00', NOW), new Date('2026-12-10T18:00').toISOString());
});

test('parseDeadline rejects garbage', () => {
  for (const bad of ['soon', '', '+3', '+h', '2026-13-45T10:00:00Z']) {
    assert.throws(() => parseDeadline(bad, NOW), (e) => e.code === 'USAGE', bad);
  }
});

test('clockPhase boundaries', () => {
  const c = { startedAt: '2026-12-09T10:00:00.000Z', deadline: '2026-12-09T20:00:00.000Z' };
  const at = (hm) => clockPhase(c, `2026-12-09T${hm}:00.000Z`);
  assert.equal(at('14:59').phase, 'explore');
  assert.equal(at('15:00').phase, 'converge');
  assert.equal(at('17:59').phase, 'converge');
  assert.equal(at('18:00').phase, 'secure');
  assert.equal(at('19:29').phase, 'secure');
  assert.equal(at('19:30').phase, 'submit-now');
  assert.equal(at('20:00').phase, 'over');
  assert.equal(at('20:00').msLeft, 0);
  const late = at('21:00');
  assert.equal(late.phase, 'over');
  assert.equal(late.msLeft, -3600000);
  assert.ok(late.share > 1);
  assert.equal(at('15:00').share, 0.5);
});
