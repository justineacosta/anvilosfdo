// Scenario 15: "use anvilos" entry. The router's engine calls behave as its bare-request procedure expects.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { makeRepo, cleanup, engine } from './_harness.mjs';
import { REPO_ROOT } from '../../anvilos-tests/helpers/fixture.mjs';

test('scenario 15: bare "use anvilos" with no delivery: status reports none, classify previews without writing', () => {
  const dir = makeRepo({ 'src/app.js': 'export const total = (s, d, sh) => s - d + sh;\n' });
  const E = engine(dir);
  try {
    const s = E.run(['status', '--brief']);
    assert.equal(s.status, 1, 'no active delivery is reported as a usage result, not a crash');
    assert.match(s.stderr, /no active delivery/, 'the router shows its menu on this message');
    E.ok(['delivery', 'classify', '--type', 'feature', '--size', 'standard']);
    assert.equal(existsSync(path.join(dir, '.anvilos', 'deliveries')), false, 'classify writes nothing');
  } finally { E.done(); cleanup(dir); }
});

test('scenario 15: bare "use anvilos" with an active delivery: status shows it, reconcile changes no work state', () => {
  const dir = makeRepo({ 'src/app.js': 'export const total = (s, d) => s - d;\n' });
  const E = engine(dir);
  try {
    E.ok(['delivery', 'init', 'shipping-total', '--type', 'bug-fix', '--size', 'small', '--risk', 'low']);
    const s = E.ok(['status', '--brief']);
    assert.match(s.stdout, /Delivery shipping-total/, 'the router offers to resume this delivery');
    const before = E.state('shipping-total');
    E.ok(['recover', 'reconcile']);
    const after = E.state('shipping-total');
    // reconcile changes no work state; it only appends one audit entry to the history
    for (const k of Object.keys(before).filter(k => !['history', 'updatedAt'].includes(k))) assert.deepEqual(after[k], before[k], `reconcile leaves ${k} unchanged`);
    assert.equal(after.history.length, before.history.length + 1);
    assert.equal(after.history.at(-1).event, 'recover.reconciled');
  } finally { E.done(); cleanup(dir); }
});

test('scenario 15: "use anvilos to <task>" hands off to an orchestrator that the registry actually lists', () => {
  const dir = makeRepo({});
  const E = engine(dir);
  try {
    const scan = E.json(['registry', 'scan']);
    const names = (scan.entries || scan).map(e => e.qualifiedName || `${e.plugin}:${e.name}`);
    assert.ok(names.includes('anvilos-core:delivery-orchestrator'), 'hand-off target is available');
    assert.ok(names.includes('anvilos-core:anvilos'), 'router is available');
    const router = readFileSync(path.join(REPO_ROOT, 'plugins/anvilos-core/skills/anvilos/SKILL.md'), 'utf8');
    assert.match(router, /delivery-orchestrator/);
  } finally { E.done(); cleanup(dir); }
});
