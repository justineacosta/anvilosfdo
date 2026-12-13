import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeDir, cleanup, writeFile, runEngine } from '../helpers/fixture.mjs';
import { meter, priceUsage, transcriptsDir, parseDuration } from '../../plugins/anvilos-core/engine/lib/meter.mjs';
import { loadData } from '../../plugins/anvilos-core/engine/lib/data.mjs';

const entry = (o) => JSON.stringify({
  type: 'assistant', timestamp: o.ts ?? '2026-12-10T10:00:00Z', requestId: o.req ?? 'r1', uuid: o.uuid ?? 'u',
  message: { id: o.id ?? 'm1', model: o.model ?? 'claude-opus-5-5', content: [{ type: 'text', text: 'SECRET-CONTENT' }],
    usage: { input_tokens: o.input ?? 10, output_tokens: o.output ?? 100, cache_read_input_tokens: o.read ?? 1000, cache_creation_input_tokens: o.write ?? 200,
      ...(o.cc ? { cache_creation: o.cc } : {}), ...(o.speed ? { speed: o.speed } : {}) } },
});

function fixture() {
  const dir = makeDir();
  writeFile(dir, 's1.jsonl', [
    JSON.stringify({ type: 'user', message: { content: 'hello' } }),
    entry({ id: 'm1' }), entry({ id: 'm1' }), // the same streamed message twice: counted once
    entry({ id: 'm2', ts: '2026-12-01T00:00:00Z' }), // outside a 2026-12-05 window
    entry({ id: 'm3', model: 'claude-unknown-9' }),
    'not json',
  ].join('\n'));
  writeFile(dir, 's1/subagents/agent-a1.jsonl', entry({ id: 'm4', model: 'claude-haiku-5-5', cc: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 200 } }));
  writeFile(dir, 's1/subagents/agent-a1.meta.json', JSON.stringify({ agentType: 'anvilos-core:codebase-scout' }));
  writeFile(dir, 's2.jsonl', entry({ id: 'm5', speed: 'fast' }));
  return dir;
}

test('transcriptsDir follows Claude Code’s project folder naming', () => {
  assert.equal(transcriptsDir('/work/my.app', { env: {}, home: '/h' }), path.join('/h', '.claude', 'projects', path.resolve('/work/my.app').replace(/[^A-Za-z0-9]/g, '-')));
  assert.equal(transcriptsDir('/w', { env: { CLAUDE_CONFIG_DIR: '/cfg' }, home: '/h' }).startsWith(path.join('/cfg', 'projects')), true);
  assert.equal(parseDuration('24h'), 86400e3);
  assert.equal(parseDuration('bad'), null);
});

test('priceUsage: 5m/1h cache writes, cache reads, long context and fast mode', () => {
  const p = loadData('pricing');
  const u = { input: 1e6, output: 1e6, cacheWrite5m: 1e6, cacheWrite1h: 1e6, cacheRead: 1e6 };
  // opus 5.5: 4 + 20 + 4*1.25 + 4*2 + 0.2
  assert.equal(priceUsage('claude-opus-5-5', u, p), 4 + 20 + 5 + 8 + 0.2);
  assert.equal(priceUsage('claude-opus-5-5', { ...u, fast: true }, p), 8 + 40 + 10 + 16 + 0.4);
  const small = { input: 1000, output: 1000, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0 };
  assert.equal(priceUsage('claude-haiku-5-5', small, p), (1000 * 0.1 + 1000 * 0.5) / 1e6);
  const big = { ...small, cacheRead: 200000 };
  assert.equal(priceUsage('claude-haiku-5-5', big, p), (1000 * 0.5 + 1000 * 2.5 + 200000 * 0.05) / 1e6, 'over 100K input uses the long-context rates');
  assert.equal(priceUsage('claude-unknown-9', small, p), null);
});

test('meter dedupes streamed entries, attributes subagents, flags unpriced models and never returns content', () => {
  const dir = fixture();
  try {
    const m = meter({ dir });
    assert.equal(m.total.requests, 5, 'm1 counted once; m2..m5');
    assert.ok(m.byAgent['anvilos-core:codebase-scout']);
    assert.equal(m.byAgent.main.requests, 4);
    assert.deepEqual(m.unpriced, ['claude-unknown-9']);
    assert.equal(m.costComplete, false);
    assert.equal(m.byModel['claude-haiku-5-5'].cacheWrite1h, 200);
    assert.equal(m.byModel['claude-haiku-5-5'].cacheWrite5m, 0);
    assert.ok(!JSON.stringify(m).includes('SECRET-CONTENT'));
    assert.ok(m.total.cacheHitRate > 0.7);
    const win = meter({ dir, since: new Date('2026-12-05T00:00:00Z') });
    assert.equal(win.total.requests, 4, 'm2 is outside the window');
    assert.equal(meter({ dir, session: 's2' }).total.requests, 1);
    assert.equal(meter({ dir: path.join(dir, 'missing') }).total.requests, 0);
  } finally { cleanup(dir); }
});

test('budget meter --record stores real usage, and limits use it instead of estimates', () => {
  const proj = makeDir();
  const dir = fixture();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'feature', '--size', 'standard'], { cwd: proj });
    const out = runEngine(['budget', 'meter', '--dir', dir, '--since', '2026-12-05T00:00:00Z', '--record', '--json'], { cwd: proj });
    const m = JSON.parse(out.stdout);
    assert.equal(m.recorded, 'd1');
    const show = JSON.parse(runEngine(['budget', 'show', '--json'], { cwd: proj }).stdout);
    assert.equal(show.used.metered.requests, 4);
    assert.ok(show.used.metered.byAgent['anvilos-core:codebase-scout']);
    assert.equal(show.check.breached, false);
    const text = runEngine(['budget', 'meter', '--dir', dir, '--since', '7d'], { cwd: proj }).stdout;
    assert.match(text, /API list-price equivalent/);
    assert.match(text, /not priced: claude-unknown-9/);
    const bad = runEngine(['budget', 'meter', '--dir', dir, '--since', 'yesterday-ish'], { cwd: proj });
    assert.equal(bad.status, 1);
  } finally { cleanup(proj); cleanup(dir); }
});
