import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './helpers/fixture.mjs';

const cmd = (plugin, name) => readFileSync(path.join(REPO_ROOT, 'plugins', plugin, 'commands', `${name}.md`), 'utf8').replace(/\r\n/g, '\n');
const body = (text) => text.slice(text.indexOf('\n---', 4) + 4).trim();
const fm = (text) => text.slice(4, text.indexOf('\n---', 4));

test('impact and improve commands exist with description', () => {
  for (const n of ['impact', 'improve']) {
    assert.ok(existsSync(path.join(REPO_ROOT, 'plugins/anvilos-core/commands', `${n}.md`)), n);
    assert.match(fm(cmd('anvilos-core', n)), /^description:\s*\S/m);
  }
  assert.match(body(cmd('anvilos-core', 'impact')), /change-impact-analysis/);
  assert.match(body(cmd('anvilos-core', 'improve')), /delivery-retrospective/);
});

test('every command body is at most 15 lines', () => {
  for (const plugin of readdirSync(path.join(REPO_ROOT, 'plugins'))) {
    const dir = path.join(REPO_ROOT, 'plugins', plugin, 'commands');
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter(x => x.endsWith('.md'))) {
      const lines = body(readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n')).split('\n').length;
      assert.ok(lines <= 15, `${plugin}/${f} has ${lines} lines`);
    }
  }
});

test('core delivery commands route to the orchestrator skills', () => {
  assert.match(body(cmd('anvilos-core', 'delivery')), /delivery-orchestrator/);
  assert.match(body(cmd('anvilos-core', 'plan')), /delivery-orchestrator/);
  assert.match(body(cmd('anvilos-core', 'plan')), /implementation/);
  assert.match(body(cmd('anvilos-core', 'audit')), /project discover/);
  assert.match(body(cmd('anvilos-core', 'audit')), /application-audit/);
  assert.match(body(cmd('anvilos-core', 'status')), /anvilos-status/);
  assert.match(body(cmd('anvilos-core', 'resume')), /workflow-resume/);
});

test('release command forbids deploying', () => {
  const b = body(cmd('anvilos-operations', 'release'));
  assert.match(b, /[Nn]ever deploy/);
  assert.match(b, /quality readiness/);
  assert.match(b, /approve --op deploy --target production/);
});

test('quality commands degrade gracefully without engine', () => {
  for (const n of ['review', 'test', 'security']) {
    const b = body(cmd('anvilos-quality', n));
    assert.match(b, /anvilos-core:delivery-orchestrator/, n);
    assert.match(b, /evidence not recorded \(anvilos-core engine unavailable\)/, n);
    assert.ok(!b.includes('engine/cli.mjs'), n);
  }
});
