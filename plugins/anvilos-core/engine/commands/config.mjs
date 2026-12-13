// config show | presets | preview | apply | plugins — project settings (.anvilos/config.json) with preview-then-save.
// The settings UI's only writer: /anvilos-core:settings and the anvilos-settings panel both call this group.
import { EngineError } from '../lib/errors.mjs';
import { validateConfig } from '../lib/schema.mjs';
import { atomicWrite, writeAnvilosJson } from '../lib/store.mjs';
import { loadData } from '../lib/data.mjs';
import { SCOPES, settingsPath, readSettingsFile, readPluginStates, applyPluginChange } from '../lib/claude-settings.mjs';
import {
  PRESETS, readConfigFile, applyChange, checkGuardrails, diffConfig, fingerprint, effectiveSettings,
} from '../lib/settings.mjs';
import { csvFlag, optFlag, print, readJsonInput, requireFlag } from './_shared.mjs';

const SUBCOMMANDS = ['show', 'presets', 'preview', 'apply', 'plugins'];

export default async function run(args, ctx) {
  const sub = args[0];
  if (sub === 'show') return show(ctx);
  if (sub === 'presets') { print(ctx, { presets: PRESETS }, (d) => Object.entries(d.presets).map(([n, p]) => `${n}: ${JSON.stringify(p)}`).join('\n')); return 0; }
  if (sub === 'preview') return previewOrApply(ctx, false);
  if (sub === 'apply') return previewOrApply(ctx, true);
  if (sub === 'plugins') return plugins(args.slice(1), ctx);
  throw new EngineError('USAGE', `config needs one of: ${SUBCOMMANDS.join(', ')}`, 1);
}

function show(ctx) {
  const file = readConfigFile(ctx.projectDir);
  const view = { exists: file.exists, ...effectiveSettings(file.raw) };
  print(ctx, view, (v) => [
    v.exists ? 'Settings from .anvilos/config.json (defaults fill the rest):' : 'No .anvilos/config.json: Anvilos defaults apply.',
    `Autonomy ${JSON.stringify(v.settings.autonomy)} · gates ${gatesText(v.settings.gates)}`,
    `Budgets ${JSON.stringify(v.settings.budgets)}`,
    ...(v.unknownKeys.length ? [`Other keys kept as they are: ${v.unknownKeys.join(', ')}`] : []),
    ...v.invalid.map(w => `Invalid: ${w} (delivery commands refuse this config until it is fixed)`),
    ...v.warnings.map(w => `Warning: ${w}`),
  ].join('\n'));
  return 0;
}

/** Gate lists for the text view, tolerant of a hand-edited file of the wrong shape (show reports those as invalid). */
function gatesText(gates) {
  const bySize = gates && typeof gates === 'object' ? gates.bySize : null;
  if (!bySize || typeof bySize !== 'object') return JSON.stringify(gates);
  return Object.entries(bySize).map(([s, g]) => `${s} [${Array.isArray(g) ? g.join(', ') : JSON.stringify(g)}]`).join(' · ');
}

/** The change a request asks for: exactly one of --input (file or -) and --preset. */
function requestedChange(ctx) {
  const preset = optFlag(ctx, 'preset');
  const hasInput = typeof ctx.flags.input === 'string';
  if (Boolean(preset) === hasInput) throw new EngineError('USAGE', 'give exactly one of --input <file|-> or --preset <name>', 1);
  if (preset) {
    if (!Object.hasOwn(PRESETS, preset)) throw new EngineError('USAGE', `unknown preset '${preset}'; use one of: ${Object.keys(PRESETS).join(', ')}`, 1);
    return PRESETS[preset];
  }
  const change = readJsonInput(ctx);
  if (change === null || typeof change !== 'object' || Array.isArray(change)) throw new EngineError('USAGE', '--input must be a JSON object of the keys to change', 1);
  return change;
}

function refused(ctx, code, reasons) {
  print(ctx, { ok: false, code, reasons }, () => reasons.map(r => `Anvilos: ${r}`).join('\n'));
  return 2;
}

const fmt = (v) => (v === undefined ? '(none)' : JSON.stringify(v));

function previewOrApply(ctx, isApply) {
  const expected = isApply ? requireFlag(ctx, 'expect', 'the fingerprint from config preview') : null;
  const change = requestedChange(ctx);
  const file = readConfigFile(ctx.projectDir);
  const fp = fingerprint(file.text, change);
  if (isApply && expected !== fp) return refused(ctx, 'STALE', ['the file changed since the preview; review again']);
  const result = applyChange(file.raw, change);
  const invalid = validateConfig(result);
  if (invalid.length) return refused(ctx, 'INVALID', invalid);
  const guard = checkGuardrails(result);
  if (guard.length) return refused(ctx, 'GUARDRAIL', guard);
  // Compare effective settings (defaults filled in) so 'before' is what Anvilos used, and a no-op preset writes nothing.
  const changes = diffConfig(effectiveSettings(file.raw).settings, effectiveSettings(result).settings);
  if (!isApply) {
    print(ctx, { ok: true, changes, fingerprint: fp, result }, (d) => [
      ...(d.changes.length ? d.changes.map(c => `${c.path}: ${fmt(c.before)} → ${fmt(c.after)}`) : ['No changes.']),
      `Fingerprint: ${d.fingerprint}`,
    ].join('\n'));
    return 0;
  }
  if (!changes.length) { print(ctx, { ok: true, written: null, changes: [] }, 'No changes; nothing written.'); return 0; }
  writeAnvilosJson(ctx.projectDir, 'config.json', result);
  print(ctx, { ok: true, written: '.anvilos/config.json', changes }, (d) => [`Saved .anvilos/config.json (${d.changes.length} change(s)).`, ...d.changes.map(c => `${c.path}: ${fmt(c.before)} → ${fmt(c.after)}`)].join('\n'));
  return 0;
}

// ---- config plugins [preview|apply] -------------------------------------------------------------------------------

function plugins(args, ctx) {
  const names = loadData('plugins').plugins;
  const action = args[0];
  if (action === undefined) {
    const view = readPluginStates(ctx.projectDir, process.env, names);
    print(ctx, view, (v) => [
      `Install scope: ${v.installScope ?? 'unknown (anvilos-core not enabled in any settings file)'}`,
      ...v.plugins.map(p => `${p.effective ? 'on ' : 'off'} ${p.name} (local ${p.local ?? '-'}, project ${p.project ?? '-'}, user ${p.user ?? '-'})`),
      ...v.broken.map(b => `Unreadable: ${b.scope} settings (${b.reason}); its values are not counted`),
    ].join('\n'));
    return 0;
  }
  if (action !== 'preview' && action !== 'apply') throw new EngineError('USAGE', 'config plugins needs no action, preview or apply', 1);
  const isApply = action === 'apply';
  const expected = isApply ? requireFlag(ctx, 'expect', 'the fingerprint from config plugins preview') : null;
  const enable = csvFlag(ctx, 'enable'), disable = csvFlag(ctx, 'disable');
  if (!enable.length && !disable.length) throw new EngineError('USAGE', 'give --enable and/or --disable with plugin names', 1);
  const both = enable.filter(n => disable.includes(n));
  if (both.length) throw new EngineError('USAGE', `a plugin can't be both enabled and disabled: ${both.join(', ')}`, 1);
  for (const n of [...enable, ...disable]) if (!names.includes(n)) throw new EngineError('USAGE', `unknown plugin '${n}'; use one of: ${names.join(', ')}`, 1);
  const requested = optFlag(ctx, 'scope');
  if (requested !== null && !SCOPES.includes(requested)) throw new EngineError('USAGE', `unknown scope '${requested}'; use one of: ${SCOPES.join(', ')}`, 1);
  if (disable.includes('anvilos-core')) return refused(ctx, 'CORE_REQUIRED', ['anvilos-core is required by every other Anvilos plugin and cannot be turned off here']);
  const scope = requested ?? readPluginStates(ctx.projectDir, process.env, names).installScope ?? 'project';
  const file = settingsPath(scope, ctx.projectDir, process.env);
  const current = readSettingsFile(file);
  const change = { scope, enable: [...enable].sort(), disable: [...disable].sort() };
  const fp = fingerprint(current.text, change);
  if (isApply && expected !== fp) return refused(ctx, 'STALE', ['the settings file changed since the preview; review again']);
  const result = applyPluginChange(current.raw, change);
  const changes = diffConfig(current.raw, result).filter(c => c.path.startsWith('enabledPlugins.'));
  // A value in a narrower scope wins, so a change saved here would not take effect for those plugins.
  const read = readPluginStates(ctx.projectDir, process.env, names);
  const states = read.plugins;
  const narrower = SCOPES.slice(0, SCOPES.indexOf(scope));
  const overridden = [];
  for (const [n, want] of [...enable.map(n => [n, true]), ...disable.map(n => [n, false])]) {
    const row = states.find(p => p.name === n);
    const s = narrower.find(x => row?.[x] !== null && row?.[x] !== undefined);
    if (s && row[s] !== want) overridden.push({ name: n, scope: s, value: row[s] });
  }
  const warnings = [
    ...overridden.map(o => `${o.name} is ${o.value ? 'on' : 'off'} in ${o.scope} settings, which win over ${scope}; change it in ${o.scope} for it to take effect`),
    ...read.broken.filter(b => narrower.includes(b.scope)).map(b => `${b.scope} settings can't be read (${b.reason}); a value there would win over ${scope}`),
  ];
  const human = (d) => [`${d.scope} settings (${d.file}):`, ...(d.changes.length ? d.changes.map(c => `${c.path}: ${fmt(c.before)} → ${fmt(c.after)}`) : ['No changes.']), ...d.warnings.map(w => `Warning: ${w}`)];
  if (!isApply) {
    print(ctx, { ok: true, scope, file, changes, overridden, warnings, fingerprint: fp }, (d) => [...human(d), `Fingerprint: ${d.fingerprint}`].join('\n'));
    return 0;
  }
  if (changes.length) atomicWrite(file, JSON.stringify(result, null, 2) + '\n');
  print(ctx, { ok: true, scope, file, changes, overridden, warnings, reload: '/reload-plugins' }, (d) => [...human(d), d.changes.length ? 'Saved. Run /reload-plugins to apply it to this session.' : 'Nothing written.'].join('\n'));
  return 0;
}
