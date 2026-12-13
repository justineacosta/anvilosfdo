import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { makeDir, cleanup, writeFile, writeJson, runEngine, REPO_ROOT } from '../helpers/fixture.mjs';

function setup() {
  const dir = makeDir();
  const home = makeDir();
  const env = { CLAUDE_CONFIG_DIR: home };
  const run = (args, input) => runEngine(['config', 'plugins', ...args, '--json'], { cwd: dir, env, input });
  return { dir, home, env, run, done: () => { cleanup(dir); cleanup(home); } };
}

const entry = (r, name) => r.json.plugins.find(p => p.name === name);

test('plugins.json lists exactly the plugins/ folders', () => {
  const data = JSON.parse(readFileSync(path.join(REPO_ROOT, 'plugins/anvilos-core/engine/data/plugins.json'), 'utf8'));
  const dirs = readdirSync(path.join(REPO_ROOT, 'plugins'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
  assert.deepEqual([...data.plugins].sort(), dirs.sort());
});

test('states read all three scopes and pick the narrowest', () => {
  const t = setup();
  try {
    writeJson(t.dir, '.claude/settings.json', { enabledPlugins: { 'anvilos-seo@anvilos': true } });
    writeJson(t.dir, '.claude/settings.local.json', { enabledPlugins: { 'anvilos-seo@anvilos': false } });
    const r = t.run([]);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(entry(r, 'anvilos-seo'), { name: 'anvilos-seo', local: false, project: true, user: null, effective: false });
    assert.equal(entry(r, 'anvilos-quality').effective, false);
  } finally { t.done(); }
});

test('installScope is where anvilos-core is on', () => {
  const t = setup();
  try {
    writeJson(t.home, 'settings.json', { enabledPlugins: { 'anvilos-core@anvilos': true } });
    assert.equal(t.run([]).json.installScope, 'user');
    writeJson(t.dir, '.claude/settings.json', { enabledPlugins: { 'anvilos-core@anvilos': true } });
    assert.equal(t.run([]).json.installScope, 'project');
  } finally { t.done(); }
});

test('preview defaults to installScope and writes nothing; apply keeps every other key and creates .claude/', () => {
  const t = setup();
  try {
    writeJson(t.home, 'settings.json', { model: 'x', permissions: { allow: ['Bash(ls)'] }, enabledPlugins: { 'anvilos-core@anvilos': true } });
    const before = readFileSync(path.join(t.home, 'settings.json'), 'utf8');
    const p = t.run(['preview', '--enable', 'anvilos-seo']);
    assert.equal(p.status, 0, p.stderr);
    assert.equal(p.json.scope, 'user');
    // JSON output drops the undefined `before` of a key that didn't exist.
    assert.deepEqual(p.json.changes, [{ path: 'enabledPlugins.anvilos-seo@anvilos', after: true }]);
    assert.equal(readFileSync(path.join(t.home, 'settings.json'), 'utf8'), before);
    const a = t.run(['apply', '--enable', 'anvilos-seo', '--expect', p.json.fingerprint]);
    assert.equal(a.status, 0, a.stderr);
    assert.equal(a.json.reload, '/reload-plugins');
    const s = JSON.parse(readFileSync(path.join(t.home, 'settings.json'), 'utf8'));
    assert.equal(s.model, 'x');
    assert.deepEqual(s.permissions, { allow: ['Bash(ls)'] });
    assert.equal(s.enabledPlugins['anvilos-seo@anvilos'], true);

    // project scope with no .claude/ folder yet
    assert.equal(existsSync(path.join(t.dir, '.claude')), false);
    const pp = t.run(['preview', '--disable', 'anvilos-seo', '--scope', 'project']);
    const ap = t.run(['apply', '--disable', 'anvilos-seo', '--scope', 'project', '--expect', pp.json.fingerprint]);
    assert.equal(ap.status, 0, ap.stderr);
    assert.equal(JSON.parse(readFileSync(path.join(t.dir, '.claude/settings.json'), 'utf8')).enabledPlugins['anvilos-seo@anvilos'], false);
  } finally { t.done(); }
});

test('preview warns when a narrower scope overrides the change', () => {
  const t = setup();
  try {
    writeJson(t.dir, '.claude/settings.local.json', { enabledPlugins: { 'anvilos-quality@anvilos': true } });
    const r = t.run(['preview', '--disable', 'anvilos-quality', '--scope', 'project']);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.json.overridden, [{ name: 'anvilos-quality', scope: 'local', value: true }]);
    assert.match(r.json.warnings[0], /anvilos-quality.*local/);
    const quiet = t.run(['preview', '--disable', 'anvilos-quality', '--scope', 'local']);
    assert.deepEqual(quiet.json.overridden, []);
  } finally { t.done(); }
});

test('the same plugin in --enable and --disable is a usage error', () => {
  const t = setup();
  try {
    assert.equal(t.run(['preview', '--enable', 'anvilos-seo', '--disable', 'anvilos-seo']).status, 1);
  } finally { t.done(); }
});

test('a settings file with a BOM and CRLF parses', () => {
  const t = setup();
  try {
    writeFile(t.dir, '.claude/settings.json', '﻿{\r\n  "enabledPlugins": { "anvilos-seo@anvilos": true }\r\n}\r\n');
    const r = t.run([]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(entry(r, 'anvilos-seo').project, true);
  } finally { t.done(); }
});

test('disabling anvilos-core is refused', () => {
  const t = setup();
  try {
    const r = t.run(['preview', '--disable', 'anvilos-core', '--scope', 'project']);
    assert.equal(r.status, 2);
    assert.equal(r.json.code, 'CORE_REQUIRED');
    assert.equal(existsSync(path.join(t.dir, '.claude')), false);
  } finally { t.done(); }
});

test('unknown plugin or scope is a usage error', () => {
  const t = setup();
  try {
    assert.equal(t.run(['preview', '--enable', 'not-a-plugin']).status, 1);
    assert.equal(t.run(['preview', '--enable', 'anvilos-seo', '--scope', 'galaxy']).status, 1);
    assert.equal(t.run(['preview']).status, 1, 'nothing to change');
  } finally { t.done(); }
});

test('a stale settings file is refused', () => {
  const t = setup();
  try {
    writeJson(t.dir, '.claude/settings.json', { enabledPlugins: {} });
    const p = t.run(['preview', '--enable', 'anvilos-seo', '--scope', 'project']);
    writeFileSync(path.join(t.dir, '.claude/settings.json'), '{ "enabledPlugins": { "x@y": true } }\n');
    const a = t.run(['apply', '--enable', 'anvilos-seo', '--scope', 'project', '--expect', p.json.fingerprint]);
    assert.equal(a.status, 2);
    assert.equal(a.json.code, 'STALE');
    assert.equal(readFileSync(path.join(t.dir, '.claude/settings.json'), 'utf8'), '{ "enabledPlugins": { "x@y": true } }\n');
  } finally { t.done(); }
});

test('an invalid settings file is BAD_SETTINGS and never overwritten', () => {
  const t = setup();
  try {
    writeFile(t.dir, '.claude/settings.json', '{ broken');
    const r = t.run(['preview', '--enable', 'anvilos-seo', '--scope', 'project']);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /settings\.json/);
  } finally { t.done(); }
});

test('config plugins lists the readable scopes and flags a broken settings file', () => {
  const t = setup();
  try {
    writeFile(t.dir, '.claude/settings.local.json', '{ broken');
    writeJson(t.dir, '.claude/settings.json', { enabledPlugins: { 'anvilos-core@anvilos': true, 'anvilos-seo@anvilos': true } });
    const r = t.run([]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(entry(r, 'anvilos-seo').effective, true);
    assert.equal(r.json.installScope, 'project');
    assert.equal(r.json.broken.length, 1);
    assert.equal(r.json.broken[0].scope, 'local');
    assert.match(r.json.broken[0].reason, /not valid JSON/);
    const text = runEngine(['config', 'plugins'], { cwd: t.dir, env: t.env });
    assert.equal(text.status, 0, text.stderr);
    assert.match(text.stdout, /Unreadable: local settings/);
  } finally { t.done(); }
});

test('preview on a readable scope warns when a narrower scope is unreadable', () => {
  const t = setup();
  try {
    writeFile(t.dir, '.claude/settings.local.json', '{ broken');
    const r = t.run(['preview', '--enable', 'anvilos-seo', '--scope', 'project']);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(r.json.warnings.some(w => /local settings can't be read/.test(w)), r.json.warnings.join(' | '));
  } finally { t.done(); }
});
