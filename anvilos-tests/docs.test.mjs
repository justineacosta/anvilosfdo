import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, makeDir, cleanup } from './helpers/fixture.mjs';
import { scanCapabilities, renderAudit } from '../plugins/anvilos-core/engine/lib/registry.mjs';
import { START, END } from '../plugins/anvilos-core/engine/lib/markers.mjs';

const read = (rel) => readFileSync(path.join(REPO_ROOT, rel), 'utf8');

test('all plugin manifests and marketplace at 0.3.0 with author Justine Acosta', () => {
  for (const p of readdirSync(path.join(REPO_ROOT, 'plugins'))) {
    const m = JSON.parse(read(`plugins/${p}/.claude-plugin/plugin.json`));
    assert.equal(m.version, '0.3.0', p);
    assert.equal(m.author.name, 'Justine Acosta', p);
  }
  const market = JSON.parse(read('.claude-plugin/marketplace.json'));
  assert.equal(market.metadata.version, '0.3.0');
  assert.equal(market.owner.name, 'Justine Acosta');
  assert.equal(JSON.parse(read('package.json')).version, '0.3.0');
  assert.equal(JSON.parse(read('ANVILOS-PACKAGE-REFERENCE.json')).version, '0.3.0');
});

test('CAPABILITY-AUDIT generated block matches current registry render', () => {
  const doc = read('docs/anvilos/CAPABILITY-AUDIT.md').replace(/\r\n/g, '\n');
  const block = doc.slice(doc.indexOf(START), doc.indexOf(END) + END.length);
  const home = makeDir();
  try {
    const fresh = renderAudit(scanCapabilities({ marketplaceRoot: REPO_ROOT, pluginsHome: null, projectDir: REPO_ROOT })).trim();
    assert.equal(block, fresh, 'regenerate with: node plugins/anvilos-core/engine/cli.mjs registry audit --out docs/anvilos/CAPABILITY-AUDIT.md');
  } finally { cleanup(home); }
  assert.match(doc, /## Classification/);
});

test('docs/anvilos/LICENSE absent; root LICENSE is MIT Justine Acosta', () => {
  assert.equal(existsSync(path.join(REPO_ROOT, 'docs/anvilos/LICENSE')), false);
  assert.match(read('LICENSE'), /MIT License[\s\S]*Justine Acosta/);
});

test('VALIDATION-REPORT mentions 0.2.0 and evals; orchestrator docs exist with known limitations', () => {
  const v = read('docs/anvilos/VALIDATION-REPORT.md');
  assert.match(v, /0\.2\.0/);
  assert.match(v, /npm run evals/);
  assert.match(v, /Not performed/);
  const o = read('docs/anvilos/ORCHESTRATOR.md');
  assert.match(o, /## Known limitations/);
  assert.match(o, /audit trail, not authentication/i);
  for (const f of ['DELIVERY-CONTRACT.md', 'CLI.md']) assert.ok(existsSync(path.join(REPO_ROOT, 'docs/anvilos', f)), f);
  assert.match(read('docs/anvilos/ROADMAP.md'), /P3[\s\S]*P4[\s\S]*P5/);
  assert.match(read('docs/anvilos/CHANGELOG.md'), /0\.2\.0/);
});

test('USAGE-GUIDE covers every command, native workflow, skill and agent, and the current version', async () => {
  const guide = read('docs/anvilos/USAGE-GUIDE.md');
  const { readdirSync } = await import('node:fs');
  const ver = JSON.parse(read('.claude-plugin/marketplace.json')).metadata.version;
  assert.match(guide, new RegExp(`Version ${ver.replace(/\./g, '\.')}`));
  for (const p of readdirSync(path.join(REPO_ROOT, 'plugins'))) {
    const dir = (sub) => path.join(REPO_ROOT, 'plugins', p, sub);
    if (existsSync(dir('commands'))) for (const f of readdirSync(dir('commands'))) assert.ok(guide.includes(`/${p}:${f.replace(/\.md$/, '')}`), `command /${p}:${f}`);
    if (existsSync(dir('workflows'))) for (const f of readdirSync(dir('workflows'))) {
      const name = /name:\s*"([^"]+)"/.exec(read(`plugins/${p}/workflows/${f}`))[1];
      assert.ok(guide.includes(`${p}:${name}`), `workflow ${p}:${name}`);
    }
    if (existsSync(dir('skills'))) for (const s of readdirSync(dir('skills'))) assert.ok(guide.includes(`\`${s}\``), `skill ${s}`);
    if (existsSync(dir('agents'))) for (const a of readdirSync(dir('agents'))) assert.ok(guide.includes(`\`${a.replace(/\.md$/, '')}\``), `agent ${a}`);
  }
});

test('README is the front page: current version, real counts, and every relative link resolves', () => {
  assert.ok(existsSync(path.join(REPO_ROOT, 'README.md')), 'README.md missing');
  const readme = read('README.md');
  const ver = JSON.parse(read('.claude-plugin/marketplace.json')).metadata.version;
  assert.ok(readme.includes(`version-${ver}-`), `README version badge must show ${ver}`);
  const reg = scanCapabilities({ marketplaceRoot: path.resolve(REPO_ROOT), pluginsHome: null, projectDir: null });
  const skills = reg.entries.filter(e => e.kind === 'skill').length;
  const agents = reg.entries.filter(e => e.kind === 'agent').length;
  assert.match(readme, new RegExp(String.raw`\b${skills} skills\b`), `README must state ${skills} skills`);
  assert.match(readme, new RegExp(String.raw`\b${agents} (specialist )?agents\b`), `README must state ${agents} agents`);
  for (const p of readdirSync(path.join(REPO_ROOT, 'plugins'))) assert.ok(readme.includes(`\`${p}\``), `README plugin table lists ${p}`);
  for (const must of ['docs/anvilos/USAGE-GUIDE.md', 'ANVILOS.md', 'LICENSE']) assert.ok(readme.includes(`](${must}`), `README links ${must}`);
  const links = [...readme.matchAll(/\]\(([^)\s]+)\)/g)].map(m => m[1]).filter(u => !/^(https?:|#|mailto:)/.test(u));
  for (const u of links) assert.ok(existsSync(path.join(REPO_ROOT, u.split('#')[0])), `README link resolves: ${u}`);
});

test('ANVILOS.md version headings track the current version', () => {
  const doc = read('ANVILOS.md');
  const ver = JSON.parse(read('.claude-plugin/marketplace.json')).metadata.version;
  assert.ok(doc.includes(`**Inventory (${ver}):**`), `ANVILOS.md inventory heading must show ${ver}`);
  assert.doesNotMatch(doc, /Orchestrator \(0\.2\.0\)/);
});

test('documentation upkeep rule is wired in: addendum, checklist, CONTRIBUTING, PR template; their links resolve', () => {
  const addendum = read('ANVILOS-CLAUDE-ADDENDUM.md');
  assert.match(addendum, /## Documentation upkeep/);
  assert.match(addendum, /docs\/anvilos\/DOCS-MAINTENANCE\.md/);
  assert.match(read('CLAUDE.md'), /@ANVILOS-CLAUDE-ADDENDUM\.md/, 'CLAUDE.md must import the addendum');
  assert.match(read('docs/anvilos/CONTRIBUTING.md'), /DOCS-MAINTENANCE\.md/);
  assert.match(read('.github/pull_request_template.md'), /DOCS-MAINTENANCE\.md/);
  const pkg = JSON.parse(read('package.json'));
  for (const s of ['docs:catalog', 'docs:page']) assert.ok(pkg.scripts[s], `npm script ${s}`);
  const checklist = read('docs/anvilos/DOCS-MAINTENANCE.md');
  for (const s of ['npm run docs:catalog', 'npm run docs:page', 'registry audit --out docs/anvilos/CAPABILITY-AUDIT.md']) assert.ok(checklist.includes(s), `checklist mentions ${s}`);
  const resolves = (file) => {
    const base = path.dirname(path.join(REPO_ROOT, file));
    for (const [, u] of read(file).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|#|mailto:)/.test(u)) continue;
      assert.ok(existsSync(path.join(base, u.split('#')[0])), `${file} link resolves: ${u}`);
    }
  };
  for (const f of ['docs/anvilos/DOCS-MAINTENANCE.md', 'docs/anvilos/CONTRIBUTING.md', 'ANVILOS.md']) resolves(f);
});

test('COMPONENT-INVENTORY.json matches the plugins on disk', () => {
  const inv = JSON.parse(read('docs/anvilos/COMPONENT-INVENTORY.json'));
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
  const files = (p, sub) => existsSync(path.join(REPO_ROOT, 'plugins', p, sub)) ? walk(path.join(REPO_ROOT, 'plugins', p, sub)) : [];
  const plugins = readdirSync(path.join(REPO_ROOT, 'plugins'));
  assert.deepEqual(Object.keys(inv).sort(), [...plugins].sort(), 'inventory lists exactly the plugins in plugins/');
  for (const p of plugins) {
    const actual = {
      skills: files(p, 'skills').filter(f => path.basename(f) === 'SKILL.md').length,
      agents: files(p, 'agents').filter(f => f.endsWith('.md')).length,
      commands: files(p, 'commands').filter(f => f.endsWith('.md')).length,
      workflows: files(p, 'workflows').filter(f => f.endsWith('.js')).length,
    };
    for (const k of Object.keys(actual)) assert.equal(inv[p][k], actual[k], `COMPONENT-INVENTORY ${p}.${k} (update docs/anvilos/COMPONENT-INVENTORY.json)`);
  }
  const engine = path.join(REPO_ROOT, 'plugins/anvilos-core/engine');
  assert.equal(inv['anvilos-core'].engine.modules, readdirSync(path.join(engine, 'lib')).filter(f => f.endsWith('.mjs')).length, 'COMPONENT-INVENTORY engine.modules = engine/lib/*.mjs');
  assert.deepEqual([...inv['anvilos-core'].engine.data].sort(), readdirSync(path.join(engine, 'data')).filter(f => f.endsWith('.json')).map(f => f.replace(/\.json$/, '')).sort(), 'COMPONENT-INVENTORY engine.data = engine/data/*.json');
  const hooks = Object.keys(JSON.parse(read('plugins/anvilos-core/hooks/hooks.json')).hooks || {});
  assert.deepEqual([...inv['anvilos-core'].hooks].sort(), hooks.sort(), 'COMPONENT-INVENTORY hooks = hooks.json events');
});
