// Regression tests for the 0.4.1 whole-branch review findings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './helpers/fixture.mjs';

const read = (rel) => readFileSync(path.join(REPO_ROOT, rel), 'utf8');
function skills() {
  const out = [];
  for (const plugin of readdirSync(path.join(REPO_ROOT, 'plugins'))) {
    const dir = path.join(REPO_ROOT, 'plugins', plugin, 'skills');
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      const rel = `plugins/${plugin}/skills/${name}/SKILL.md`;
      if (existsSync(path.join(REPO_ROOT, rel))) out.push({ rel, text: read(rel) });
    }
  }
  return out;
}

test('every registry route in a skill names a real intent or the <intent> placeholder', () => {
  const intents = new Set(Object.keys(JSON.parse(read('plugins/anvilos-core/engine/data/routing.json')).intents));
  for (const s of skills()) {
    for (const [, raw] of s.text.matchAll(/registry route ("[^"]*"|[^\s`]+)/g)) {
      const v = raw.replace(/^"|"$/g, '');
      assert.ok(v === '<intent>' || intents.has(v), `${s.rel}: registry route ${raw} is not a known intent`);
    }
  }
});

test('a skill that tells the model to run task complete also tells it to run task submit first', () => {
  for (const s of skills()) {
    if (/task complete\b/.test(s.text)) assert.match(s.text, /task submit/, `${s.rel} names task complete without task submit`);
  }
});

test('multi-tenant row-level security is set per transaction and cannot be bypassed by the app role', () => {
  const t = read('plugins/anvilos-domain-packs/skills/multi-tenant-saas-engineering/SKILL.md');
  assert.doesNotMatch(t, /uses a session setting the API sets/);
  assert.match(t, /SET LOCAL/);
  assert.match(t, /FORCE ROW LEVEL SECURITY/);
  assert.match(t, /BYPASSRLS/);
  assert.match(t, /through the (connection )?pool/i);
});

test('hosted configuration writes need approval in the Vercel and Supabase skills', () => {
  const vercel = read('plugins/anvilos-integrations/skills/vercel-integration/SKILL.md');
  assert.match(vercel, /approve --op external-write --target <env> --statement/);
  assert.match(vercel, /approve --op credential-change --target production --statement/);
  const supabase = read('plugins/anvilos-integrations/skills/supabase-integration/SKILL.md');
  assert.match(supabase, /approve --op external-write --target <env> --statement/);
});

test('parallel work: task plan is not claimed to find overlaps, and worktree overlap needs both tasks isolated', () => {
  const p = read('plugins/anvilos-core/skills/parallel-agent-work/SKILL.md');
  assert.doesNotMatch(p, /cycles, overlaps/);
  assert.match(p, /both tasks/i);
  assert.match(read('plugins/anvilos-core/skills/engineering-methods/references/worktree-management.md'), /both tasks/i);
});

test('executing-plans stops for the full list of sensitive operations', () => {
  const t = read('plugins/anvilos-core/skills/engineering-methods/references/executing-plans.md');
  for (const w of ['production', 'destructive', 'migration', 'credential', 'publishing', 'external-write', 'financial']) assert.match(t, new RegExp(w), `executing-plans must name ${w}`);
});

test('consent is required by law or policy, not only when the user says so', () => {
  for (const rel of ['plugins/anvilos-domain-packs/skills/growth-marketing-engineering/SKILL.md', 'plugins/anvilos-quality/skills/privacy-data-governance/SKILL.md']) {
    const t = read(rel);
    assert.doesNotMatch(t, /where the user says (it's|they're) required/, rel);
    assert.match(t, /law or (project )?policy/, rel);
  }
});

test('plugin-authoring names the core dependency every non-core manifest declares', () => {
  const t = read('plugins/anvilos-core/skills/plugin-authoring/SKILL.md');
  assert.match(t, /"dependencies": \["anvilos-core"\]/);
});
