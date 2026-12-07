// Scenario 01 — New SaaS product: classification, discovery, requirements, architecture/design gates, agent selection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, engine, req } from './_harness.mjs';

test('scenario 01: greenfield SaaS is large, uses all phases and five gates, and gates scope on Q01/Q02', () => {
  const dir = makeRepo({ 'README.md': '# new product\n' });
  const E = engine(dir);
  try {
    const c = E.json(['delivery', 'classify', '--type', 'saas', '--size', 'large', '--risk', 'medium', '--greenfield', '--layers', 'frontend,backend,db,auth']);
    assert.equal(c.path, 'greenfield-product');
    assert.equal(c.phases.length, 12);
    assert.deepEqual(c.gates, ['scope', 'architecture', 'design', 'implementation', 'release']);
    assert.equal(c.contractDepth.required.length, 10);
    E.ok(['delivery', 'init', 'tenant-billing', '--type', 'saas', '--size', 'large', '--greenfield', '--layers', 'frontend,backend,db,auth', '--request', 'Build a multi-tenant billing SaaS']);
    const route = E.json(['registry', 'route', 'new-feature']);
    assert.deepEqual(route.unavailable, []);
    assert.ok(route.agents.some(a => a.qualifiedName === 'anvilos-engineering:product-analyst'));
    assert.ok(route.agents.some(a => a.qualifiedName === 'anvilos-engineering:system-architect'));
    E.ok(['req', 'add'], [req('Tenants are isolated'), req('Invoices are generated monthly')]);
    const refused = E.run(['approve', 'scope', '--statement', 'Looks good']);
    assert.equal(refused.status, 2);
    assert.match(refused.stderr, /q01/);
    assert.match(refused.stderr, /q02/);
    E.answerReport('q01');
    E.answerReport('q02');
    E.ok(['approve', 'scope', '--statement', 'Approved: tenant isolation and monthly invoicing for v1']);
    assert.equal(E.code(['approve', 'architecture', '--statement', 'ok']), 2, 'architecture needs q03');
    assert.equal(E.code(['approve', 'design', '--statement', 'ok']), 2, 'design needs a design artifact');
    const s = E.state('tenant-billing');
    assert.equal(s.requirements.every(r => r.status === 'approved'), true);
    assert.equal(s.scope.baselines.length, 1);
  } finally { E.done(); cleanup(dir); }
});
