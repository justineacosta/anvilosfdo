// Claude Code settings files (enabledPlugins) for turning Anvilos plugins on or off in local, project or user scope.
// Every other key in a settings file is kept; the `config plugins` command previews before it writes.
import { existsSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EngineError } from './errors.mjs';

/** Narrowest first: a value in a narrower scope wins. */
export const SCOPES = Object.freeze(['local', 'project', 'user']);
export const MARKETPLACE = 'anvilos';

export function settingsPath(scope, projectDir, env = process.env) {
  if (scope === 'local') return path.join(projectDir, '.claude', 'settings.local.json');
  if (scope === 'project') return path.join(projectDir, '.claude', 'settings.json');
  if (scope === 'user') return path.join(env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'settings.json');
  throw new EngineError('USAGE', `unknown scope '${scope}'; use one of: ${SCOPES.join(', ')}`, 1);
}

/** Read a settings file without changing it; a BOM is stripped. Invalid JSON is BAD_SETTINGS (exit 1). */
export function readSettingsFile(file) {
  if (!existsSync(file)) return { exists: false, text: '', raw: {} };
  const text = readFileSync(file, 'utf8');
  let raw;
  try { raw = JSON.parse(text.replace(/^﻿/, '')); }
  catch { throw new EngineError('BAD_SETTINGS', `not valid JSON: ${file}`, 1); }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) throw new EngineError('BAD_SETTINGS', `not a JSON object: ${file}`, 1);
  return { exists: true, text, raw };
}

const key = (name) => `${name}@${MARKETPLACE}`;
const flag = (raw, name) => (typeof raw?.enabledPlugins?.[key(name)] === 'boolean' ? raw.enabledPlugins[key(name)] : null);

/**
 * Each plugin's value per scope, the effective state (narrowest scope with a value), and where anvilos-core is on.
 * A settings file that can't be read counts as empty and is listed in `broken`, so one bad file doesn't hide the rest.
 */
export function readPluginStates(projectDir, env, names) {
  const broken = [];
  const raws = Object.fromEntries(SCOPES.map(s => {
    const file = settingsPath(s, projectDir, env);
    try { return [s, readSettingsFile(file).raw]; }
    catch (err) {
      if (err?.code !== 'BAD_SETTINGS') throw err;
      broken.push({ scope: s, file, reason: err.message });
      return [s, {}];
    }
  }));
  const plugins = names.map(name => {
    const row = { name, local: flag(raws.local, name), project: flag(raws.project, name), user: flag(raws.user, name) };
    const scope = SCOPES.find(s => row[s] !== null);
    return { ...row, effective: scope ? row[scope] : false };
  });
  const installScope = SCOPES.find(s => flag(raws[s], 'anvilos-core') === true) ?? null;
  return { plugins, installScope, broken };
}

/** Set enabledPlugins["<name>@anvilos"] for each name; every other key is kept. The input is not mutated. */
export function applyPluginChange(raw, { enable = [], disable = [] }) {
  const out = JSON.parse(JSON.stringify(raw || {}));
  const ep = out.enabledPlugins && typeof out.enabledPlugins === 'object' && !Array.isArray(out.enabledPlugins) ? out.enabledPlugins : {};
  for (const n of enable) ep[key(n)] = true;
  for (const n of disable) ep[key(n)] = false;
  out.enabledPlugins = ep;
  return out;
}
