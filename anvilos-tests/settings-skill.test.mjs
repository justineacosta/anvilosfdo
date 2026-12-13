// /anvilos-core:settings: the guided settings command and its skill (spec: docs/superpowers/specs/2026-12-13-anvilos-settings-ui-design.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './helpers/fixture.mjs';

const read = (rel) => readFileSync(path.join(REPO_ROOT, rel), 'utf8');
const SKILL = 'plugins/anvilos-core/skills/anvilos-settings/SKILL.md';
const CMD = 'plugins/anvilos-core/commands/settings.md';

test('the settings skill previews before it saves', () => {
  const s = read(SKILL);
  assert.match(s, /^---\nname: anvilos-settings\n/);
  assert.ok(s.includes('config preview'));
  assert.ok(s.includes('--expect'));
  assert.ok(s.includes('config show --json'));
  assert.ok(s.includes('config plugins'));
});

test('the settings skill keeps scope and release and says to reload after plugin changes', () => {
  const s = read(SKILL);
  assert.match(s, /scope and release/i);
  assert.match(s, /never offer (removing|to remove)/i);
  assert.ok(s.includes('/reload-plugins'));
  assert.ok(s.includes('/anvilos-settings:panel'), 'offers the panel when it is installed');
});

test('guarded-command patterns are read-only in the settings skill', () => {
  const s = read(SKILL);
  assert.match(s, /extraPatterns[^\n]*read-only|read-only[^\n]*extraPatterns/i);
});

test('the settings command loads the skill and takes a section or preset', () => {
  const c = read(CMD);
  assert.match(c, /^description:\s*\S/m);
  assert.match(c, /argument-hint: "\[section \| preset <name>\]"/);
  assert.ok(c.includes('`anvilos-settings` skill'));
  assert.ok(c.includes('$ARGUMENTS'));
});
