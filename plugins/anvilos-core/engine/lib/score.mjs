import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
// Challenge scores: parse a metric from command output, rank attempts, find the best. Pure functions.

const NUM = '(-?\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)';

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

/** Last match wins. Reads `m = n`, `m: n`, `m: a/b`, or the last JSON-object line holding "m"; `pattern` (group 1, optional group 2 as `of`) overrides. */
export function parseScore(output, { metric, pattern } = {}) {
  const text = String(output ?? '');
  if (pattern) {
    let last = null;
    for (const m of text.matchAll(new RegExp(pattern, 'g'))) if (Number.isFinite(Number(m[1]))) last = m;
    if (!last) return null;
    const of = last[2] !== undefined && Number.isFinite(Number(last[2])) ? Number(last[2]) : null;
    return { value: Number(last[1]), of };
  }
  if (!metric) return null;
  const line = new RegExp(`(?<![\\w.])${escapeRe(metric)}\\s*[=:]\\s*${NUM}(?:\\s*/\\s*${NUM})?`, 'i');
  let found = null;
  for (const raw of text.split(/\r?\n/)) {
    const t = raw.trim();
    if (t.startsWith('{') && t.endsWith('}')) {
      try {
        const v = JSON.parse(t)?.[metric];
        if (typeof v === 'number' && Number.isFinite(v)) { found = { value: v, of: null }; continue; }
      } catch { /* not JSON; fall through to the text forms */ }
    }
    const m = line.exec(t);
    if (m) found = { value: Number(m[1]), of: m[2] !== undefined ? Number(m[2]) : null };
  }
  return found;
}

export function rankValue(entry) {
  const { value, of } = entry.score;
  return of ? value / of : value;
}

/** Best score evidence by the challenge direction. Manual records rank only for system challenges. */
export function bestScore(state) {
  const c = state.challenge;
  if (!c) return null;
  let best = null;
  for (const e of state.evidence || []) {
    const counts = (e.kind === 'score' && e.score?.parsed) || (c.kind === 'system' && e.kind === 'manual' && e.score?.manual);
    if (!counts) continue;
    if (!best) { best = e; continue; }
    const better = c.direction === 'min' ? rankValue(e) < rankValue(best) : rankValue(e) > rankValue(best);
    if (better) best = e;
  }
  return best;
}

/** sha256 hex of the configured output file's bytes, read directly (gitignored files count); null when unset or missing. */
export function outputHash(projectDir, output) {
  if (!output) return null;
  try { return createHash('sha256').update(readFileSync(path.resolve(projectDir, output))).digest('hex'); } catch { return null; }
}
