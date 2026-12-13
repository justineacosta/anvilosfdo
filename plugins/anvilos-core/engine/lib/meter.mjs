// Real token and cost metering from Claude Code's local session transcripts (0.6.0).
// Reads only the `usage`, `model`, ids and timestamps of assistant entries, plus each subagent's
// `agent-*.meta.json` agentType. Message content is never kept or printed. Read-only and offline.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadData } from './data.mjs';

/** Claude Code stores a project's transcripts under <config>/projects/<cwd with non-alphanumerics as '-'>. */
export function transcriptsDir(projectDir, { env = process.env, home = os.homedir() } = {}) {
  const config = env.CLAUDE_CONFIG_DIR || path.join(home, '.claude');
  return path.join(config, 'projects', path.resolve(projectDir).replace(/[^A-Za-z0-9]/g, '-'));
}

function listFiles(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isFile() && e.name.endsWith('.jsonl')) out.push({ file: p, session: e.name.replace(/\.jsonl$/, ''), agent: 'main' });
    else if (e.isDirectory()) {
      const sub = path.join(p, 'subagents');
      if (!existsSync(sub)) continue;
      for (const f of readdirSync(sub)) {
        if (!f.endsWith('.jsonl')) continue;
        let agent = 'subagent';
        try { agent = JSON.parse(readFileSync(path.join(sub, f.replace(/\.jsonl$/, '.meta.json')), 'utf8')).agentType || agent; } catch { /* no meta */ }
        out.push({ file: path.join(sub, f), session: e.name, agent });
      }
    }
  }
  return out;
}

/** Parse a duration like 24h, 7d, 30m into milliseconds, or null. */
export function parseDuration(s) {
  const m = /^(\d+)([mhd])$/.exec(String(s || ''));
  return m ? Number(m[1]) * { m: 60e3, h: 3600e3, d: 86400e3 }[m[2]] : null;
}

const zero = () => ({ requests: 0, input: 0, output: 0, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0, costUsd: 0 });

/** Cost of one request's usage on a model, or null when the model is not in the price table. */
export function priceUsage(model, u, pricing = loadData('pricing')) {
  const row = pricing.models[model];
  if (!row) return null;
  const totalIn = u.input + u.cacheWrite5m + u.cacheWrite1h + u.cacheRead;
  let p = row;
  if (row.longContext && totalIn > row.longContext.thresholdTokens) p = { ...row, ...row.longContext };
  if (u.fast && row.fast) p = { ...p, input: row.fast.input, output: row.fast.output, cacheRead: row.fast.cacheRead ?? p.cacheRead * (row.fast.input / row.input) };
  const mt = 1e6;
  return (u.input * p.input + u.cacheWrite5m * p.input * pricing.cacheWrite5mMultiplier + u.cacheWrite1h * p.input * pricing.cacheWrite1hMultiplier + u.cacheRead * p.cacheRead + u.output * p.output) / mt;
}

function usageOf(entry) {
  const u = entry.message.usage;
  const cc = u.cache_creation || null;
  const write = u.cache_creation_input_tokens || 0;
  const w1h = cc ? (cc.ephemeral_1h_input_tokens || 0) : 0;
  const w5m = cc ? (cc.ephemeral_5m_input_tokens || 0) : write;
  return { input: u.input_tokens || 0, output: u.output_tokens || 0, cacheWrite5m: w5m, cacheWrite1h: w1h, cacheRead: u.cache_read_input_tokens || 0, fast: u.speed === 'fast' };
}

/**
 * meter({ dir, since, until, session }) → totals, byModel, byAgent, unpriced models, files scanned.
 * Entries are deduplicated by message id + request id (streamed messages repeat their usage).
 */
export function meter({ dir, since = null, until = null, session = null, pricing = loadData('pricing') } = {}) {
  const seen = new Map();
  const files = listFiles(dir).filter(f => !session || f.session === session);
  for (const f of files) {
    let text;
    try { if (since && statSync(f.file).mtimeMs < since.getTime()) continue; text = readFileSync(f.file, 'utf8'); } catch { continue; }
    for (const line of text.split('\n')) {
      if (!line.includes('"usage"')) continue;
      let e;
      try { e = JSON.parse(line); } catch { continue; }
      if (e.type !== 'assistant' || !e.message?.usage || !e.message.model || e.message.model === '<synthetic>') continue;
      const ts = e.timestamp ? new Date(e.timestamp) : null;
      if (since && (!ts || ts < since)) continue;
      if (until && ts && ts > until) continue;
      const key = `${e.message.id || e.uuid}|${e.requestId || ''}`;
      seen.set(key, { model: e.message.model, agent: f.agent, session: f.session, usage: usageOf(e) });
    }
  }
  const total = zero(), byModel = {}, byAgent = {}, unpriced = new Set();
  let priced = true;
  for (const r of seen.values()) {
    const cost = priceUsage(r.model, r.usage, pricing);
    if (cost === null) { unpriced.add(r.model); priced = false; }
    for (const bucket of [total, (byModel[r.model] ??= zero()), (byAgent[r.agent] ??= zero())]) {
      bucket.requests++;
      for (const k of ['input', 'output', 'cacheWrite5m', 'cacheWrite1h', 'cacheRead']) bucket[k] += r.usage[k];
      bucket.costUsd += cost ?? 0;
    }
  }
  const round = (b) => ({ ...b, costUsd: Math.round(b.costUsd * 1e4) / 1e4, tokens: b.input + b.output + b.cacheWrite5m + b.cacheWrite1h + b.cacheRead, cacheHitRate: hitRate(b) });
  return {
    dir, window: { since: since?.toISOString() ?? null, until: until?.toISOString() ?? null, session },
    filesScanned: files.length, total: round(total),
    byModel: Object.fromEntries(Object.entries(byModel).map(([k, v]) => [k, round(v)])),
    byAgent: Object.fromEntries(Object.entries(byAgent).map(([k, v]) => [k, round(v)])),
    unpriced: [...unpriced], costComplete: priced, pricesAsOf: pricing.asOf, priceSource: pricing.source,
  };
}

function hitRate(b) {
  const inTotal = b.input + b.cacheWrite5m + b.cacheWrite1h + b.cacheRead;
  return inTotal ? Math.round((b.cacheRead / inTotal) * 1000) / 1000 : 0;
}
