// Scenario 05 — Backend API development: architecture, contracts, security review independence, integration testing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, engine, task } from './_harness.mjs';

test('scenario 05: api layer requires the security gate; a review by the implementer is ignored', () => {
  const dir = makeRepo({ 'src/routes.js': '// api\n' });
  const E = engine(dir);
  try {
    assert.equal(E.json(['delivery', 'classify', '--type', 'api', '--size', 'standard', '--layers', 'api,db']).path, 'api-development');
    E.ok(['delivery', 'init', 'orders-api', '--type', 'api', '--size', 'standard', '--layers', 'api,db']);
    E.ok(['task', 'add'], task({ title: 'Orders endpoint', owner: 'anvilos-engineering:backend-engineer' }));
    const gates = E.json(['quality', 'evaluate']);
    assert.equal(gates.security.required, true);
    assert.equal(gates['code-review'].required, true);
    E.ok(['evidence', 'record', '--actor', 'anvilos-engineering:backend-engineer'], { kind: 'review', gate: 'security', summary: 'I reviewed my own endpoint', producedBy: 'anvilos-engineering:backend-engineer', relatesTo: ['T-001'], findings: [] });
    const self = E.json(['quality', 'evaluate', 'security']).security;
    assert.equal(self.status, 'BLOCKED');
    assert.match(self.reasons.join(' '), /independent review required/);
    E.ok(['evidence', 'record'], { kind: 'review', gate: 'security', summary: 'AuthZ on orders checked; input validated', producedBy: 'anvilos-quality:security-reviewer', relatesTo: ['T-001'], findings: [{ title: 'No rate limit on POST /orders', severity: 'medium', status: 'open', recommendation: 'Add a per-tenant limiter' }] });
    const ind = E.json(['quality', 'evaluate', 'security']).security;
    assert.equal(ind.status, 'PASS WITH WARNINGS');
    assert.match(ind.reasons.join(' '), /rate limit/);
  } finally { E.done(); cleanup(dir); }
});
