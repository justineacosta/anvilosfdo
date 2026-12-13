// anvilos-settings panel: pure state and engine client (the TSX module only draws), plus the plugin boundary.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './helpers/fixture.mjs';
import {
  TABS, createModel, setValue, choosePreset, togglePlugin, setPluginScope, isLocked, pendingConfigChange, pendingPluginChange, pendingCount, formatChange,
} from '../plugins/anvilos-settings/hooks/model.mjs';
import { engineArgv, parseEngineResult, coreRootCandidates, coreRootFromInstalled } from '../plugins/anvilos-settings/hooks/engine-client.mjs';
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
