// Project settings (.anvilos/config.json) for the settings UI: presets, guardrails, change/diff/fingerprint and file handling.
// Pure functions apart from readConfigFile; the `config` command is the only writer.
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { EngineError } from './errors.mjs';
import { anvilosRoot, defaultConfig } from './store.mjs';
import { validateConfig } from './schema.mjs';

/** Gates every job size keeps: no setting removes the scope or release approval. */
export const LOCKED_GATES = Object.freeze(['scope', 'release']);

const ALL_GATES = ['scope', 'architecture', 'design', 'implementation', 'release'];

// Balanced and Strict have no token or cost caps: null removes any a previous preset (Lean) wrote.
const NO_CAPS = Object.freeze({ estimatedTokens: null, estimatedCostUsd: null });

/** One-pick profiles; each writes explicit values for the keys it covers. Balanced equals defaultConfig(). */
export const PRESETS = Object.freeze({
  balanced: {
    gates: { bySize: { small: ['scope', 'release'], standard: ['scope', 'implementation', 'release'], large: [...ALL_GATES] } },
    budgets: { small: { agentDispatches: 15, ...NO_CAPS }, standard: { agentDispatches: 40, ...NO_CAPS }, large: { agentDispatches: 120, ...NO_CAPS }, retriesPerTask: 3, parallelWriters: 3 },
    quality: { requireAccessibilityReviewForUiChanges: true },
  },
  lean: {
    gates: { bySize: { small: ['scope', 'release'], standard: ['scope', 'release'], large: [...ALL_GATES] } },
    budgets: {
      small: { agentDispatches: 10, estimatedTokens: 1500000, estimatedCostUsd: 3 },
      standard: { agentDispatches: 30, estimatedTokens: 6000000, estimatedCostUsd: 12 },
      large: { agentDispatches: 60, estimatedTokens: 15000000, estimatedCostUsd: 30 },
      retriesPerTask: 2,
      parallelWriters: 3,
    },
  },
  strict: {
    gates: { bySize: { small: ['scope', 'implementation', 'release'], standard: ['scope', 'architecture', 'implementation', 'release'], large: [...ALL_GATES] } },
    budgets: { small: { agentDispatches: 15, ...NO_CAPS }, standard: { agentDispatches: 40, ...NO_CAPS }, large: { agentDispatches: 120, ...NO_CAPS }, retriesPerTask: 2, parallelWriters: 1 },
    quality: { requireAccessibilityReviewForUiChanges: true },
  },
});

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

export function configPath(projectDir) { return path.join(anvilosRoot(projectDir), 'config.json'); }

/** Read .anvilos/config.json without validating it; a BOM is stripped. Invalid JSON is BAD_CONFIG (exit 1). */
export function readConfigFile(projectDir) {
  const f = configPath(projectDir);
  if (!existsSync(f)) return { exists: false, text: '', raw: {} };
  const text = readFileSync(f, 'utf8');
  let raw;
  try { raw = JSON.parse(text.replace(/^﻿/, '')); }
  catch { throw new EngineError('BAD_CONFIG', `config is not valid JSON: ${f}`, 1); }
  return { exists: true, text, raw };
}

/** Deep-merge `change` into `raw`: objects merge, arrays and scalars replace, null deletes. Inputs are not mutated. */
export function applyChange(raw, change) {
  const out = clone(raw) ?? {};
  for (const [k, v] of Object.entries(change || {})) {
    if (v === null) delete out[k];
    else if (isObj(v) && isObj(out[k])) out[k] = applyChange(out[k], v);
    else if (isObj(v)) out[k] = applyChange({}, v);
    else out[k] = clone(v);
  }
  return out;
}

/** Reasons a config breaks the locked gates; only sizes it lists explicitly are checked (defaults include both). */
export function checkGuardrails(cfg) {
  const reasons = [];
  const bySize = cfg?.gates?.bySize;
  if (!isObj(bySize)) return reasons;
  for (const [size, list] of Object.entries(bySize)) {
    if (list === null || list === undefined) continue;
    const gates = Array.isArray(list) ? list : [];
    for (const g of LOCKED_GATES) if (!gates.includes(g)) reasons.push(`gates.bySize.${size}: must include '${g}'`);
  }
  return reasons;
}

function leaves(obj, prefix = '', out = new Map()) {
  for (const [k, v] of Object.entries(obj || {})) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (isObj(v) && Object.keys(v).length) leaves(v, p, out);
    else out.set(p, v);
  }
  return out;
}

/** Leaf-level differences (arrays compared whole), sorted by path; a missing side is undefined. */
export function diffConfig(before, after) {
  const a = leaves(before), b = leaves(after);
  const paths = [...new Set([...a.keys(), ...b.keys()])].sort();
  const out = [];
  for (const p of paths) {
    const x = a.get(p), y = b.get(p);
    if (JSON.stringify(x) !== JSON.stringify(y)) out.push({ path: p, before: x, after: y });
  }
  return out;
}

function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (isObj(v)) return `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}

/** sha256 of the current file text plus the canonical change: apply refuses when it no longer matches. */
export function fingerprint(text, change) {
  return createHash('sha256').update(`${text}\0${canonical(change)}`).digest('hex');
}

export function serializeConfig(obj) { return JSON.stringify(obj, null, 2) + '\n'; }

const KNOWN_KEYS = new Set([...Object.keys(defaultConfig()), '$schema']);

/** Defaults merged with the file, where each leaf came from, unknown top-level keys, guardrail warnings and schema errors. */
export function effectiveSettings(rawIn) {
  const raw = isObj(rawIn) ? rawIn : {};
  const settings = applyChange(defaultConfig(), raw);
  const fromFile = leaves(raw);
  const sources = {};
  for (const p of leaves(settings).keys()) {
    sources[p] = [...fromFile.keys()].some(f => f === p || f.startsWith(`${p}.`) || p.startsWith(`${f}.`)) ? 'file' : 'default';
  }
  const unknownKeys = Object.keys(raw || {}).filter(k => !KNOWN_KEYS.has(k));
  return { settings, sources, unknownKeys, warnings: checkGuardrails(raw), invalid: validateConfig(rawIn) };
}
