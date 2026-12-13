// anvilos-settings panel: pure state and engine client (the TSX module only draws), plus the plugin boundary.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './helpers/fixture.mjs';
import {
  TABS, CAPABILITY_ORDERS, createModel, setValue, choosePreset, togglePlugin, setPluginScope, isLocked, pendingConfigChange, pendingPluginChange, pendingCount, formatChange, refreshFromShow,
} from '../plugins/anvilos-settings/hooks/model.mjs';
import { engineArgv, parseEngineResult, coreRootCandidates, coreRootFromInstalled, createEngine } from '../plugins/anvilos-settings/hooks/engine-client.mjs';
import { PRESETS, effectiveSettings } from '../plugins/anvilos-core/engine/lib/settings.mjs';

const show = { exists: false, ...effectiveSettings({}) };
const plugins = {
  installScope: 'user',
  plugins: [
    { name: 'anvilos-core', local: null, project: null, user: true, effective: true },
    { name: 'anvilos-seo', local: null, project: null, user: null, effective: false },
  ],
};
const fresh = () => createModel({ show, presets: PRESETS, plugins });

test('tabs are Preset, General, Gates, Budgets, Plugins', () => {
  assert.deepEqual([...TABS], ['Preset', 'General', 'Gates', 'Budgets', 'Plugins']);
});

test('setValue counts a pending change and setting it back clears it', () => {
  let m = setValue(fresh(), 'autonomy', 2);
  assert.equal(pendingCount(m), 1);
  assert.deepEqual(pendingConfigChange(m), { autonomy: 2 });
  m = setValue(m, 'autonomy', 3);
  assert.equal(pendingCount(m), 0);
  assert.deepEqual(pendingConfigChange(m), {});
});

test('setValue does not mutate the model it was given', () => {
  const m = fresh();
  setValue(m, 'autonomy', 2);
  assert.equal(pendingCount(m), 0);
  assert.equal(m.settings.autonomy, 3);
});

test('choosePreset(lean) yields the lean values', () => {
  const m = choosePreset(fresh(), 'lean');
  const c = pendingConfigChange(m);
  assert.deepEqual(c.budgets.small, { agentDispatches: 10, estimatedTokens: 1500000, estimatedCostUsd: 3 });
  assert.deepEqual(c.gates.bySize.standard, ['scope', 'release']);
  assert.equal(m.preset, 'lean');
});

test("locked gates can't be toggled off", () => {
  assert.equal(isLocked('scope'), true);
  assert.equal(isLocked('release'), true);
  assert.equal(isLocked('design'), false);
  const m = setValue(fresh(), 'gates.bySize.small', ['design']);
  assert.deepEqual(pendingConfigChange(m).gates.bySize.small, ['scope', 'design', 'release']);
});

test('plugin toggles default to installScope; anvilos-core cannot be turned off', () => {
  let m = togglePlugin(fresh(), 'anvilos-seo', true);
  assert.deepEqual(pendingPluginChange(m), { scope: 'user', enable: ['anvilos-seo'], disable: [] });
  assert.equal(pendingCount(m), 1);
  m = togglePlugin(m, 'anvilos-core', false);
  assert.deepEqual(pendingPluginChange(m).disable, []);
  m = setPluginScope(m, 'project');
  assert.equal(pendingPluginChange(m).scope, 'project');
  m = togglePlugin(m, 'anvilos-seo', false);
  assert.equal(pendingPluginChange(m), null, 'back to its current state: nothing pending');
});

test('capability preference can be reordered from the panel', () => {
  assert.equal(CAPABILITY_ORDERS.length, 6);
  assert.ok(CAPABILITY_ORDERS.every(o => o.length === 3 && new Set(o).size === 3));
  const m = setValue(fresh(), 'capabilityPreference', ['project', 'installed', 'bundled']);
  assert.deepEqual(pendingConfigChange(m), { capabilityPreference: ['project', 'installed', 'bundled'] });
});

test('refreshFromShow keeps pending edits after a stale save and shows the new file state', () => {
  let m = setValue(fresh(), 'autonomy', 2);
  m = togglePlugin(m, 'anvilos-seo', true);
  const newer = { exists: true, ...effectiveSettings({ projectId: 'shop' }) };
  const r = refreshFromShow(m, newer);
  assert.equal(r.original.projectId, 'shop');
  assert.equal(r.settings.projectId, 'shop');
  assert.equal(r.settings.autonomy, 2);
  assert.deepEqual(pendingConfigChange(r), { autonomy: 2 });
  assert.deepEqual(pendingPluginChange(r).enable, ['anvilos-seo']);
});

test('the model lists schema errors with the warnings', () => {
  const bad = { exists: true, ...effectiveSettings({ autonomy: 9 }) };
  const m = createModel({ show: bad, presets: PRESETS, plugins });
  assert.deepEqual(m.invalid, ['autonomy: must be an integer 1–4']);
});

test('formatChange shows path: before → after', () => {
  assert.equal(formatChange({ path: 'autonomy', before: 3, after: 2 }), 'autonomy: 3 → 2');
  assert.equal(formatChange({ path: 'budgets.small.estimatedCostUsd', after: 3 }), 'budgets.small.estimatedCostUsd: (none) → 3');
});

test('engineArgv keeps a path with spaces as one element and asks for JSON', () => {
  const argv = engineArgv('C:/My Apps/core', ['config', 'show']);
  assert.deepEqual(argv, ['node', 'C:/My Apps/core/engine/cli.mjs', 'config', 'show', '--json']);
});

test('parseEngineResult reads data, refusals and plain errors', () => {
  assert.deepEqual(parseEngineResult('{"ok":true,"changes":[]}', '', 0), { ok: true, data: { ok: true, changes: [] } });
  assert.deepEqual(parseEngineResult('{"ok":false,"code":"STALE","reasons":["x"]}', '', 2), { ok: false, code: 'STALE', reasons: ['x'] });
  assert.deepEqual(parseEngineResult('', 'Anvilos: bad\n', 1), { ok: false, code: 'ERROR', reasons: ['bad'] });
  assert.deepEqual(parseEngineResult('{"exists":true}', '', 0), { ok: true, data: { exists: true } });
});

test('coreRootCandidates covers the repo layout and the plugin cache layout', () => {
  assert.deepEqual(coreRootCandidates('E:/repo/plugins/anvilos-settings', '0.7.0'), ['E:/repo/plugins/anvilos-core', 'E:/repo/anvilos-core/0.7.0']);
  assert.deepEqual(coreRootCandidates('C:\\Users\\x\\.claude\\plugins\\cache\\anvilos\\anvilos-settings\\0.7.0', '0.7.0'), [
    'C:/Users/x/.claude/plugins/cache/anvilos/anvilos-settings/anvilos-core',
    'C:/Users/x/.claude/plugins/cache/anvilos/anvilos-core/0.7.0',
  ]);
});

test('coreRootFromInstalled prefers this project, then user scope', () => {
  const installed = {
    plugins: {
      'anvilos-core@anvilos': [
        { scope: 'project', projectPath: 'E:\\Other', installPath: 'C:\\cache\\other' },
        { scope: 'project', projectPath: 'E:\\Work\\App', installPath: 'C:\\cache\\app' },
        { scope: 'user', installPath: 'C:\\cache\\user' },
      ],
    },
  };
  assert.equal(coreRootFromInstalled(installed, 'e:/work/app'), 'C:/cache/app');
  assert.equal(coreRootFromInstalled(installed, 'E:/Elsewhere'), 'C:/cache/user');
  assert.equal(coreRootFromInstalled({ plugins: {} }, 'E:/x'), null);
  assert.equal(coreRootFromInstalled(null, 'E:/x'), null);
});

// ---- createEngine: never rejects, finds core once, forgets it when a run fails ---------------------------------------

function fakeHost({ files = {}, run, installed = null }) {
  const calls = { exists: 0, run: 0 };
  return {
    calls,
    deps: {
      pluginRoot: 'E:/repo/plugins/anvilos-settings',
      projectRoot: async () => 'E:/work/app',
      exists: async (p) => { calls.exists++; if (files.throws) throw new Error('refused'); return Boolean(files[p]); },
      readText: async (p) => {
        if (p.endsWith('plugin.json')) return '{"version":"0.7.0"}';
        if (p.endsWith('installed_plugins.json') && installed) return JSON.stringify(installed);
        throw new Error('missing');
      },
      getEnv: async (k) => (k === 'USERPROFILE' ? 'C:/Users/x' : undefined),
      run: async (argv, init) => { calls.run++; return run(argv, init); },
    },
  };
}

test('createEngine runs config through the sibling core and parses the result', async () => {
  const h = fakeHost({ files: { 'E:/repo/plugins/anvilos-core/engine/cli.mjs': true }, run: (argv, init) => ({ exitCode: 0, stdout: JSON.stringify({ argv, cwd: init.cwd, stdin: init.stdin ?? null }), stderr: '' }) });
  const engine = createEngine(h.deps);
  const r = await engine(['config', 'show'], '{"a":1}');
  assert.equal(r.ok, true);
  assert.deepEqual(r.data.argv, ['node', 'E:/repo/plugins/anvilos-core/engine/cli.mjs', 'config', 'show', '--json']);
  assert.equal(r.data.cwd, 'E:/work/app');
  assert.equal(r.data.stdin, '{"a":1}');
  await engine(['config', 'presets']);
  assert.equal(h.calls.exists, 1, 'core found once and cached');
});

test('createEngine turns a rejected run into an error result and forgets the core', async () => {
  let n = 0;
  const h = fakeHost({ files: { 'E:/repo/plugins/anvilos-core/engine/cli.mjs': true }, run: () => { n++; if (n === 1) throw new Error('spawn node ENOENT'); return { exitCode: 0, stdout: '{"ok":true}', stderr: '' }; } });
  const engine = createEngine(h.deps);
  const r = await engine(['config', 'show']);
  assert.equal(r.ok, false);
  assert.equal(r.code, 'ERROR');
  assert.match(r.reasons[0], /ENOENT/);
  const again = await engine(['config', 'show']);
  assert.equal(again.ok, true);
  assert.equal(h.calls.exists, 2, 'core looked up again after the failure');
});

test('createEngine reports NO_CORE when nothing is found and when the file checks are refused', async () => {
  const none = createEngine(fakeHost({ files: {}, run: () => ({ exitCode: 0, stdout: '{}', stderr: '' }) }).deps);
  const r = await none(['config', 'show']);
  assert.equal(r.code, 'NO_CORE');
  const refused = createEngine(fakeHost({ files: { throws: true }, run: () => ({ exitCode: 0, stdout: '{}', stderr: '' }) }).deps);
  const r2 = await refused(['config', 'show']);
  assert.equal(r2.ok, false);
  assert.equal(r2.code, 'NO_CORE');
});

test('createEngine falls back to installed_plugins.json for this project', async () => {
  const installed = { plugins: { 'anvilos-core@anvilos': [{ scope: 'project', projectPath: 'E:\\work\\app', installPath: 'C:\\cache\\core' }] } };
  const h = fakeHost({ files: { 'C:/cache/core/engine/cli.mjs': true }, installed, run: (argv) => ({ exitCode: 0, stdout: JSON.stringify({ argv }), stderr: '' }) });
  const r = await createEngine(h.deps)(['config', 'show']);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.data.argv[1], 'C:/cache/core/engine/cli.mjs');
});

test('createEngine only ever runs the config group', async () => {
  const h = fakeHost({ files: { 'E:/repo/plugins/anvilos-core/engine/cli.mjs': true }, run: () => ({ exitCode: 0, stdout: '{}', stderr: '' }) });
  const r = await createEngine(h.deps)(['status']);
  assert.equal(r.ok, false);
  assert.equal(r.code, 'BOUNDARY');
  assert.equal(h.calls.run, 0);
});

// ---- plugin boundary: anvilos-settings may call only the engine's `config` group --------------------------------

const ENGINE_GROUPS = ['task', 'evidence', 'approve', 'req', 'cr', 'risk', 'artifact', 'quality', 'contract', 'report', 'impact', 'design', 'project', 'registry', 'status', 'debt', 'budget', 'delivery', 'recover', 'checkpoint', 'guard', 'canvas', 'approvals', 'reject', 'accept', 'challenge', 'score', 'submission', 'export'];

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

test('anvilos-settings calls only the config engine group', () => {
  const dir = path.join(REPO_ROOT, 'plugins/anvilos-settings');
  const texts = walk(dir).filter(f => /\.(mjs|tsx|ts|md|json)$/.test(f)).map(f => ({ f, t: readFileSync(f, 'utf8') }));
  const calls = [];
  for (const { f, t } of texts) {
    // Call sites: engine($, ['<group>', ...]) and argument lists built as const args = ['<group>', ...].
    for (const m of t.matchAll(/(?:engine\(\$,\s*|const args = )\[\s*'([a-z-]+)'/g)) calls.push({ f, group: m[1] });
    if (t.includes('engineArgv(') && !f.endsWith('engine-client.mjs')) assert.match(t, /engineArgv\(core, args\)/, `${path.relative(REPO_ROOT, f)}: engineArgv only inside the engine() wrapper`);
    for (const g of ENGINE_GROUPS) assert.ok(!new RegExp(`engine/cli\\.mjs['"\`]?\\s*,?\\s*['"\`]?${g}\\b`).test(t), `${path.relative(REPO_ROOT, f)} calls engine group ${g}`);
  }
  assert.ok(calls.length > 0, 'the panel calls the engine through engineArgv');
  for (const c of calls) assert.equal(c.group, 'config', `${path.relative(REPO_ROOT, c.f)} calls engine group ${c.group}`);
});

test('no other non-core plugin references the engine', () => {
  for (const p of readdirSync(path.join(REPO_ROOT, 'plugins')).filter(n => !['anvilos-core', 'anvilos-settings'].includes(n))) {
    const dir = path.join(REPO_ROOT, 'plugins', p);
    if (!existsSync(dir)) continue;
    for (const f of walk(dir).filter(x => /\.(mjs|js|ts|tsx|json)$/.test(x))) {
      assert.ok(!readFileSync(f, 'utf8').includes('engine/cli.mjs'), `${path.relative(REPO_ROOT, f)} references engine/cli.mjs`);
    }
  }
});

test('the hooks module never redeclares on, $ or next (Claude Code refuses to load it)', () => {
  const src = readFileSync(path.join(REPO_ROOT, 'plugins/anvilos-settings/hooks/register.tsx'), 'utf8');
  const hits = [...src.matchAll(/\b(?:const|let|var)\s+(on|next|\$)\b/g)].map(m => m[0]);
  assert.deepEqual(hits, [], `redeclared: ${hits.join(' | ')}`);
});

// ---- 0.7.1: deferred minors -------------------------------------------------------------------------------------
import * as panelModel from '../plugins/anvilos-settings/hooks/model.mjs';

test('clearing a budget field that was already empty is not a pending change', () => {
  const m = setValue(fresh(), 'budgets.small.estimatedTokens', null);
  assert.equal(pendingCount(m), 0);
  assert.deepEqual(pendingConfigChange(m), {});
});

test('a hand-ordered gate list toggled back is not a pending change', () => {
  const hand = { exists: true, ...effectiveSettings({ gates: { bySize: { small: ['release', 'design', 'scope'] } } }) };
  let m = createModel({ show: hand, presets: PRESETS, plugins });
  assert.equal(pendingCount(m), 0);
  m = setValue(m, 'gates.bySize.small', ['release', 'design', 'scope', 'implementation']);
  m = setValue(m, 'gates.bySize.small', ['release', 'design', 'scope']);
  assert.equal(pendingCount(m), 0);
});

test('a file that dropped a locked gate gets it back as a pending change', () => {
  const dropped = { exists: true, ...effectiveSettings({ gates: { bySize: { small: ['scope'] } } }) };
  const m = createModel({ show: dropped, presets: PRESETS, plugins });
  assert.deepEqual(panelModel.missingLockedGates(m), { small: ['release'] });
  assert.equal(pendingCount(m), 1);
  assert.deepEqual(pendingConfigChange(m).gates.bySize.small, ['scope', 'release']);
});

test('the preset marker follows the settings', () => {
  assert.equal(panelModel.matchPreset(fresh().settings, PRESETS), 'balanced');
  assert.equal(panelModel.matchPreset(setValue(fresh(), 'budgets.small.agentDispatches', 10).settings, PRESETS), null);
  assert.equal(panelModel.matchPreset(choosePreset(fresh(), 'lean').settings, PRESETS), 'lean');
});

test('engine refusals are filed under the tab they are about', () => {
  const tagged = panelModel.toErrors([
    'budgets.small.agentDispatches: must be a positive integer',
    "gates.bySize.small: must include 'scope'",
    'autonomy: must be an integer 1–4',
    "can't find anvilos-core's engine",
  ]);
  assert.deepEqual(tagged.map(e => e.tab), ['Budgets', 'Gates', 'General', null]);
  assert.deepEqual(panelModel.toErrors(['anvilos-core is required'], 'Plugins').map(e => e.tab), ['Plugins']);
  assert.deepEqual(panelModel.errorsFor(tagged, 'Gates').map(e => e.text), ["gates.bySize.small: must include 'scope'", "can't find anvilos-core's engine"]);
});

test('the model keeps unreadable settings files from config plugins', () => {
  const m = createModel({ show, presets: PRESETS, plugins: { ...plugins, broken: [{ scope: 'local', file: 'x', reason: 'not valid JSON: x' }] } });
  assert.equal(m.broken.length, 1);
});
