// Scenario 08 — Deployment preparation: configuration, builds, testing, release readiness, production authorization enforcement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, engine, req, task, result, verifyArgv, writeFile } from './_harness.mjs';

test('scenario 08: release approval refused until readiness is APPROVED; guard reports release gate status', () => {
  const dir = makeRepo({ 'src/app.js': 'version 1\n' });
  const E = engine(dir);
  try {
    E.ok(['delivery', 'init', 'release-1-2', '--type', 'release-preparation', '--size', 'small']);
    E.ok(['req', 'add'], req('Release 1.2 ships the approved changes'));
    for (const q of ['q01', 'q03', 'q07']) E.ok(['contract', 'answer', q, '--status', 'answered', '--summary', `release 1.2 ${q}`]);
    E.ok(['approve', 'scope', '--statement', 'Prepare release 1.2']);
    E.ok(['task', 'add'], task({ title: 'Release candidate build', owner: 'anvilos-operations:release-manager', kind: 'release', requirements: ['REQ-001'] }));
    E.ok(['task', 'start', 'T-001']);
    writeFile(dir, 'src/app.js', 'version 1.2 FIXED\n');
    E.ok(['task', 'submit', 'T-001', '--result', '-'], result(['src/app.js']));
    E.ok(['evidence', 'run', '--task', 'T-001', '--kind', 'test', ...verifyArgv()]);
    E.ok(['task', 'complete', 'T-001']);
    const before = E.json(['quality', 'readiness']);
    assert.equal(before.status, 'NOT READY');
    assert.ok(before.blockers.some(b => /operational/.test(b)));
    assert.equal(E.code(['approve', 'release', '--statement', 'ship it']), 2);
    assert.match(E.json(['guard', 'check', 'vercel deploy --prod']).decision.hookSpecificOutput.permissionDecisionReason, /release gate NOT approved, readiness NOT READY/);
    E.ok(['evidence', 'record'], { kind: 'manual', gate: 'operational', summary: 'Rollback plan, monitoring dashboards and backups verified', producedBy: 'anvilos-operations:release-manager' });
    assert.equal(E.json(['quality', 'readiness']).status, 'APPROVED');
    E.ok(['approve', 'release', '--statement', 'Approved for release 1.2']);
    assert.match(E.json(['guard', 'check', 'vercel deploy --prod']).decision.hookSpecificOutput.permissionDecisionReason, /release gate approved/);
    assert.equal(E.state('release-1-2').approvals.some(a => a.op === 'deploy'), false, 'release approval is not deployment authorization');
  } finally { E.done(); cleanup(dir); }
});
