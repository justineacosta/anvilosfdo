// config show | presets | preview | apply — project settings (.anvilos/config.json) with preview-then-save.
// The settings UI's only writer: /anvilos-core:settings and the anvilos-settings panel both call this group.
import { EngineError } from '../lib/errors.mjs';
import { validateConfig } from '../lib/schema.mjs';
import { writeAnvilosJson } from '../lib/store.mjs';
import {
  PRESETS, readConfigFile, applyChange, checkGuardrails, diffConfig, fingerprint, effectiveSettings,
} from '../lib/settings.mjs';
import { optFlag, print, readJsonInput, requireFlag } from './_shared.mjs';

const SUBCOMMANDS = ['show', 'presets', 'preview', 'apply'];

export default async function run(args, ctx) {
  const sub = args[0];
  if (sub === 'show') return show(ctx);
  if (sub === 'presets') { print(ctx, { presets: PRESETS }, (d) => Object.entries(d.presets).map(([n, p]) => `${n}: ${JSON.stringify(p)}`).join('\n')); return 0; }
  if (sub === 'preview') return previewOrApply(ctx, false);
  if (sub === 'apply') return previewOrApply(ctx, true);
  throw new EngineError('USAGE', `config needs one of: ${SUBCOMMANDS.join(', ')}`, 1);
}

function show(ctx) {
  const file = readConfigFile(ctx.projectDir);
  const view = { exists: file.exists, ...effectiveSettings(file.raw) };
  print(ctx, view, (v) => [
    v.exists ? 'Settings from .anvilos/config.json (defaults fill the rest):' : 'No .anvilos/config.json: Anvilos defaults apply.',
    `Autonomy ${v.settings.autonomy} · gates ${Object.entries(v.settings.gates.bySize).map(([s, g]) => `${s} [${g.join(', ')}]`).join(' · ')}`,
    `Budgets ${JSON.stringify(v.settings.budgets)}`,
    ...(v.unknownKeys.length ? [`Other keys kept as they are: ${v.unknownKeys.join(', ')}`] : []),
    ...v.warnings.map(w => `Warning: ${w}`),
  ].join('\n'));
  return 0;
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
