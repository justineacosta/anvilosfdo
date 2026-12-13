import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { makeDir, cleanup, runEngine } from '../helpers/fixture.mjs';
import { toolsetFor, modelId, TOOLSET } from '../../plugins/anvilos-core/engine/lib/export.mjs';

test('toolsetFor keeps only the agent’s own tools and always turns the web tools off', () => {
  const ro = toolsetFor(['Read', 'Grep', 'Glob']);
  assert.equal(ro.type, TOOLSET);
  assert.deepEqual(ro.configs.map(c => c.name).sort(), ['bash', 'edit', 'web_fetch', 'web_search', 'write']);
  assert.ok(ro.configs.every(c => c.enabled === false));
  const impl = toolsetFor(['Read', 'Grep', 'Glob', 'Edit', 'Write', 'Bash']);
  assert.deepEqual(impl.configs.map(c => c.name).sort(), ['web_fetch', 'web_search']);
  assert.equal(toolsetFor(['Read', 'WebFetch']).configs.some(c => c.name === 'web_fetch'), true, 'web stays off even if listed');
});

test('modelId maps Claude Code aliases to current model IDs and passes full IDs through', () => {
  assert.equal(modelId('haiku'), 'claude-haiku-5-5');
  assert.equal(modelId('sonnet'), 'claude-sonnet-5-5');
  assert.equal(modelId('opus'), 'claude-opus-5-5');
  assert.equal(modelId('inherit'), 'claude-opus-5-5');
  assert.equal(modelId('claude-sonnet-5'), 'claude-sonnet-5');
});

test('export managed-agents writes ant apply files, copies bundled skills, and refuses to overwrite', () => {
  const out = makeDir();
  try {
    const r = runEngine(['export', 'managed-agents', '--agents', 'anvilos-quality:security-reviewer,anvilos-core:codebase-scout', '--out', out, '--json'], { cwd: out });
    assert.equal(r.status, 0, r.stderr);
    const res = JSON.parse(r.stdout);
    assert.deepEqual(res.agents.sort(), ['anvilos-core:codebase-scout', 'anvilos-quality:security-reviewer']);
    const sec = readFileSync(path.join(out, 'agents', 'security-reviewer.md'), 'utf8');
    assert.match(sec, /^---\nname: "anvilos-quality-security-reviewer"/);
    assert.match(sec, /model:\n  id: "claude-opus-5-5"\n  effort: "xhigh"/);
    assert.match(sec, /type: "agent_toolset_20260401"/);
    assert.match(sec, /- name: "write"\n        enabled: false/);
    assert.match(sec, /outside an Anvilos delivery/);
    assert.match(sec, /## Role/, 'the agent body becomes the system prompt');
    assert.match(sec, /skills:\n  - "\.\.\/skills\/security-engineering"/);
    assert.ok(existsSync(path.join(out, 'skills', 'security-engineering', 'SKILL.md')));
    assert.match(readFileSync(path.join(out, 'agents', 'codebase-scout.md'), 'utf8'), /id: "claude-haiku-5-5"\n  effort: "low"/);
    assert.match(readFileSync(path.join(out, 'environments', 'anvilos.yaml'), 'utf8'), /type: "limited"/);
    const again = runEngine(['export', 'managed-agents', '--agents', 'anvilos-core:codebase-scout', '--out', out], { cwd: out });
    assert.equal(again.status, 2);
    assert.match(again.stderr, /refusing to overwrite/);
    assert.equal(runEngine(['export', 'managed-agents', '--agents', 'anvilos-core:codebase-scout', '--out', out, '--force'], { cwd: out }).status, 0);
  } finally { cleanup(out); }
});

test('export managed-agents: all agents, unknown names and usage errors', () => {
  const out = makeDir();
  try {
    const all = runEngine(['export', 'managed-agents', '--agents', 'all', '--out', out, '--json'], { cwd: out });
    assert.equal(all.status, 0, all.stderr);
    assert.equal(readdirSync(path.join(out, 'agents')).length, 57);
    for (const f of readdirSync(path.join(out, 'agents'))) assert.match(readFileSync(path.join(out, 'agents', f), 'utf8'), /effort: "(low|medium|high|xhigh|max)"/, f);
    const bad = runEngine(['export', 'managed-agents', '--agents', 'nope:agent', '--out', path.join(out, 'x')], { cwd: out });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /unknown agent/);
    assert.equal(runEngine(['export', 'managed-agents', '--out', out], { cwd: out }).status, 1);
    assert.equal(runEngine(['export', 'nope'], { cwd: out }).status, 1);
  } finally { cleanup(out); }
});
