// Panel state for the Anvilos settings panel: pure functions, no I/O. The engine's `config` command validates and saves;
// this only tracks what the person changed so the footer can count it and Preview can send it.

export const TABS = Object.freeze(['Preset', 'General', 'Gates', 'Budgets', 'Plugins']);
export const GATE_ORDER = Object.freeze(['scope', 'architecture', 'design', 'implementation', 'release']);
const LOCKED = new Set(['scope', 'release']);
/** Every order of the three capability sources, for the General tab's picker. */
export const CAPABILITY_ORDERS = Object.freeze([
  ['installed', 'bundled', 'project'], ['installed', 'project', 'bundled'], ['bundled', 'installed', 'project'],
  ['bundled', 'project', 'installed'], ['project', 'installed', 'bundled'], ['project', 'bundled', 'installed'],
]);
const CORE = 'anvilos-core';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
// An absent value and null both mean "not set" (an empty budget field), so they compare equal.
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function isLocked(gate) { return LOCKED.has(gate); }

function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (isObj(o) ? o[k] : undefined), obj);
}

function setPath(obj, path, value) {
  const keys = path.split('.');
  let o = obj;
  for (const k of keys.slice(0, -1)) { if (!isObj(o[k])) o[k] = {}; o = o[k]; }
  o[keys.at(-1)] = value;
}

function deletePath(obj, path) {
  const keys = path.split('.');
  const parents = [obj];
  for (const k of keys.slice(0, -1)) { const next = parents.at(-1)?.[k]; if (!isObj(next)) return; parents.push(next); }
  delete parents.at(-1)[keys.at(-1)];
  for (let i = keys.length - 2; i >= 0; i--) if (Object.keys(parents[i + 1]).length === 0) delete parents[i][keys[i]];
}

function leafCount(obj) {
  return Object.values(obj || {}).reduce((n, v) => n + (isObj(v) ? leafCount(v) : 1), 0);
}

/** A gate list as saved: the locked gates always in, in the engine's canonical order. */
function normaliseGates(list) {
  const chosen = new Set([...(Array.isArray(list) ? list : []), ...LOCKED]);
  return GATE_ORDER.filter(g => chosen.has(g));
}

/** The gates a list has, in canonical order, without adding the locked ones: what the file actually says. */
function canonicalGates(list) {
  const chosen = new Set(Array.isArray(list) ? list : []);
  return GATE_ORDER.filter(g => chosen.has(g));
}

/** For each size whose saved gate list dropped a locked gate: the gates missing. */
export function missingLockedGates(model) {
  const out = {};
  for (const [size, list] of Object.entries(model.original?.gates?.bySize || {})) {
    const missing = [...LOCKED].filter(g => !(Array.isArray(list) && list.includes(g)));
    if (missing.length) out[size] = GATE_ORDER.filter(g => missing.includes(g));
  }
  return out;
}

/** Locked gates the file dropped come back as pending changes, so the next save restores them. */
function restoreLockedGates(model) {
  let m = model;
  for (const size of Object.keys(missingLockedGates(model))) m = setValue(m, `gates.bySize.${size}`, model.original.gates.bySize[size]);
  return m;
}

/** show = `config show --json`, presets = `config presets --json`.presets, plugins = `config plugins --json`. */
export function createModel({ show, presets, plugins }) {
  return restoreLockedGates({
    tab: TABS[0],
    preset: null,
    original: clone(show.settings),
    settings: clone(show.settings),
    unknownKeys: [...(show.unknownKeys || [])],
    warnings: [...(show.warnings || [])],
    invalid: [...(show.invalid || [])],
    presets: clone(presets),
    plugins: clone(plugins.plugins || []),
    broken: clone(plugins.broken || []),
    pending: {},
    pluginPending: { scope: plugins.installScope || 'project', enable: [], disable: [] },
  });
}

/** After the file changed under us (a stale save): take the file's new state, keep every pending edit on top of it. */
export function refreshFromShow(model, show) {
  const m = clone(model);
  m.original = clone(show.settings);
  m.unknownKeys = [...(show.unknownKeys || [])];
  m.warnings = [...(show.warnings || [])];
  m.invalid = [...(show.invalid || [])];
  const merge = (base, over) => {
    const out = clone(base) ?? {};
    for (const [k, v] of Object.entries(over || {})) out[k] = isObj(v) && isObj(out[k]) ? merge(out[k], v) : clone(v);
    return out;
  };
  m.settings = merge(m.original, m.pending);
  return restoreLockedGates(m);
}

/** Change one setting by dot path; setting it back to its saved value clears it from the pending change. */
export function setValue(model, path, value) {
  const m = clone(model);
  const isGates = /^gates\.bySize\.[a-z]+$/.test(path);
  const v = isGates ? normaliseGates(value) : clone(value);
  setPath(m.settings, path, v);
  // A hand-ordered gate list is the same list: compare in canonical order.
  const saved = isGates ? canonicalGates(getPath(m.original, path)) : getPath(m.original, path);
  if (same(saved, v)) deletePath(m.pending, path);
  else setPath(m.pending, path, v);
  return m;
}

/** Apply a preset's values as pending changes (each still previewed before saving). */
export function choosePreset(model, name) {
  const preset = model.presets?.[name];
  if (!preset) return model;
  let m = clone(model);
  const walk = (obj, prefix) => {
    for (const [k, v] of Object.entries(obj)) {
      const p = prefix ? `${prefix}.${k}` : k;
      if (isObj(v)) walk(v, p); else m = setValue(m, p, v);
    }
  };
  walk(preset, '');
  m.preset = name;
  return m;
}

/** Turn a plugin on or off; anvilos-core stays on; back to its current state means nothing pending. */
export function togglePlugin(model, name, on) {
  if (name === CORE && !on) return model;
  const m = clone(model);
  const pp = m.pluginPending;
  pp.enable = pp.enable.filter(n => n !== name);
  pp.disable = pp.disable.filter(n => n !== name);
  const current = m.plugins.find(p => p.name === name)?.effective ?? false;
  if (on !== current) (on ? pp.enable : pp.disable).push(name);
  return m;
}

export function setPluginScope(model, scope) {
  const m = clone(model);
  m.pluginPending.scope = scope;
  return m;
}

export function pendingConfigChange(model) { return clone(model.pending); }

export function pendingPluginChange(model) {
  const { scope, enable, disable } = model.pluginPending;
  return enable.length || disable.length ? { scope, enable: [...enable], disable: [...disable] } : null;
}

export function pendingCount(model) {
  return leafCount(model.pending) + model.pluginPending.enable.length + model.pluginPending.disable.length;
}

const fmt = (v) => (v === undefined ? '(none)' : JSON.stringify(v));
export function formatChange(c) { return `${c.path}: ${fmt(c.before)} → ${fmt(c.after)}`; }

/** The preset whose every value the settings already have, or null. */
export function matchPreset(settings, presets) {
  const fits = (preset, prefix) => Object.entries(preset).every(([k, v]) => {
    const p = prefix ? `${prefix}.${k}` : k;
    return isObj(v) ? fits(v, p) : same(getPath(settings, p), v);
  });
  return Object.keys(presets || {}).find(name => fits(presets[name], '')) ?? null;
}

const TAB_OF_KEY = { budgets: 'Budgets', gates: 'Gates', autonomy: 'General', capabilityPreference: 'General', projectId: 'General', quality: 'General', profile: 'General', sensitiveOperations: 'General' };

/** The tab an engine reason is about, from its leading `path:`; null when it is about no one setting. */
export function errorTab(reason) {
  const m = /^([A-Za-z][\w.]*):/.exec(String(reason));
  return m ? TAB_OF_KEY[m[1].split('.')[0]] ?? null : null;
}

/** Reasons as panel errors, each filed under its tab (or `fallback`, or null for every tab). */
export function toErrors(reasons, fallback = null) {
  return (reasons || []).map(text => ({ text: String(text), tab: errorTab(text) ?? fallback }));
}

/** The errors a tab shows: its own and the ones about no tab. */
export function errorsFor(errors, tab) {
  return (errors || []).filter(e => e.tab === null || e.tab === tab);
}
