// Scenario 07 — Security review: capability selection, risk classification, findings, remediation reporting.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, engine } from './_harness.mjs';

test('scenario 07: high finding fails the security gate and blocks readiness; critical findings cannot be waived', () => {
  const dir = makeRepo({ 'src/auth.js': '// auth\n' });
  const E = engine(dir);
  try {
    const c = E.json(['delivery', 'classify', '--type', 'security-review', '--size', 'standard', '--risk', 'high', '--layers', 'auth']);
    assert.deepEqual(c.phases, ['00-intake', '01-discovery', '08-security', '10-handoff']);
    E.ok(['delivery', 'init', 'auth-review', '--type', 'security-review', '--size', 'standard', '--risk', 'high', '--layers', 'auth']);
    assert.ok(E.json(['registry', 'route', 'security-review']).agents.some(a => a.qualifiedName === 'anvilos-quality:security-reviewer'));
    E.ok(['evidence', 'record'], { kind: 'review', gate: 'security', producedBy: 'anvilos-quality:security-reviewer', summary: 'Session handling review', findings: [{ title: 'Session fixation on login', severity: 'high', status: 'open' }] });
    assert.equal(E.json(['quality', 'evaluate', 'security']).security.status, 'FAILED');
    assert.equal(E.json(['quality', 'readiness']).status, 'BLOCKED');
    E.ok(['evidence', 'record'], { kind: 'review', gate: 'security', producedBy: 'anvilos-quality:security-reviewer', summary: 'Token storage', findings: [{ title: 'JWT secret committed', severity: 'critical', status: 'open' }] });
    const w = E.run(['approve', '--waiver', 'security', '--statement', 'ship anyway']);
    assert.equal(w.status, 2);
    assert.match(w.stderr, /critical/);
    E.ok(['evidence', 'finding', 'EV-001', 'EV-001-F1', '--status', 'resolved', '--note', 'Session id rotated on login']);
    E.ok(['evidence', 'finding', 'EV-002', 'EV-002-F1', '--status', 'resolved', '--note', 'Secret rotated and removed from history']);
    assert.equal(E.json(['quality', 'evaluate', 'security']).security.status, 'PASS');
  } finally { E.done(); cleanup(dir); }
});
