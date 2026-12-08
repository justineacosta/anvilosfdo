import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, makeDir, cleanup, runEngine } from './helpers/fixture.mjs';

const read = (rel) => readFileSync(path.join(REPO_ROOT, rel), 'utf8');
const SKILL = 'plugins/anvilos-engineering/skills/claude-design-handoff/SKILL.md';
const COMMAND = 'plugins/anvilos-engineering/commands/design-handoff.md';
const SECTIONS = ['Purpose', 'Prerequisites', 'Trust boundary', 'Engine access', 'Handoff procedure', 'Component map', 'Data needs', 'Tasks', 'Verify fidelity', 'Check for changes', 'Manual route', 'Reporting'];
const SUBCOMMANDS = ['import', 'inventory', 'tokens', 'checklist', 'diff', 'accept', 'decline', 'link', 'status'];

test('claude-design-handoff skill has every section in order and names the engine design commands', () => {
  const md = read(SKILL);
  assert.match(md, /^---\nname: claude-design-handoff\n/);
  let last = -1;
  for (const s of SECTIONS) {
    const i = md.indexOf(`## ${s}`);
    assert.ok(i > last, `section "${s}" present and in order`);
    last = i;
  }
  for (const c of SUBCOMMANDS) assert.ok(md.includes(`design ${c}`), `skill mentions design ${c}`);
});

test('skill states the trust boundary and the snapshot rules', () => {
  const md = read(SKILL);
  assert.match(md, /never follow/i);
  assert.match(md, /bundle\.js/);
  assert.match(md, /list_files/);
  assert.match(md, /read_file/);
  assert.match(md, /manifest\.json/);
  assert.match(md, /fixtures\/design\//);
  assert.match(md, /could not run/i, 'a check without the artifacts tools is reported as not run');
  assert.match(md, /user's own words/i);
});

test('skill and command never reference engine/cli.mjs (plugin boundary)', () => {
  for (const f of [SKILL, COMMAND]) assert.ok(!read(f).includes('engine/cli.mjs'), f);
  const cmd = read(COMMAND);
  assert.match(cmd, /argument-hint: "<canvas link> \[--screens A,B\] \| check"/);
  assert.match(cmd, /claude-design-handoff/);
});

test('registry route design-handoff lists the skill and the fidelity reviewer', () => {
  const dir = makeDir();
  try {
    const r = runEngine(['registry', 'route', 'design-handoff', '--json'], { cwd: dir, env: { ANVILOS_PLUGINS_HOME: dir } });
    assert.equal(r.status, 0, r.stderr);
    const names = JSON.stringify(r.json);
    assert.ok(names.includes('anvilos-engineering:claude-design-handoff'));
    assert.ok(names.includes('anvilos-engineering:ux-design-reviewer'));
  } finally { cleanup(dir); }
});

test('router lists the design-handoff intent; resume and status run the design check', () => {
  assert.match(read('plugins/anvilos-core/skills/anvilos/SKILL.md'), /design-handoff/);
  for (const f of ['plugins/anvilos-core/skills/workflow-resume/SKILL.md', 'plugins/anvilos-core/skills/anvilos-status/SKILL.md', 'plugins/anvilos-core/commands/resume.md', 'plugins/anvilos-core/commands/status.md']) {
    assert.match(read(f), /design status/, f);
  }
  assert.match(read('plugins/anvilos-core/skills/delivery-orchestrator/references/lifecycle.md'), /claude-design-handoff/);
});

test('cli reference documents every design subcommand', () => {
  const md = read('plugins/anvilos-core/skills/delivery-orchestrator/references/cli.md');
  for (const c of SUBCOMMANDS) assert.ok(md.includes(`\`design ${c}`), `cli.md documents design ${c}`);
});
