// Scenario 06 — Database migration: impact analysis, data protection, migration planning, recovery planning, guard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, engine } from './_harness.mjs';

test('scenario 06: db layer makes Q09 required; recovery report refuses to assume reversibility; migration commands escalate', () => {
  const dir = makeRepo({ 'supabase/migrations/001.sql': 'create table t(id int);\n' });
  const E = engine(dir);
  try {
    const c = E.json(['delivery', 'classify', '--type', 'database-migration', '--size', 'small', '--layers', 'db']);
    assert.equal(c.path, 'database-migration');
    assert.ok(c.contractDepth.required.includes('q09'));
    assert.ok(c.phases.includes('09-release'));
    E.ok(['delivery', 'init', 'split-names', '--type', 'database-migration', '--size', 'small', '--layers', 'db']);
    E.ok(['report', 'render', 'q09']);
    assert.match(E.report('reports/q09-recovery.md', 'split-names'), /destructive migrations are not assumed reversible/);
    assert.ok(E.json(['contract', 'check']).missing.includes('q09'));
    const g = E.json(['guard', 'check', 'supabase db push']);
    assert.equal(g.classification.class, 'migration');
    assert.equal(g.decision.hookSpecificOutput.permissionDecision, 'ask');
    assert.equal(E.json(['guard', 'check', 'npx prisma migrate dev']).classification.sensitive, false);
    E.ok(['approve', '--op', 'migration', '--target', 'staging', '--statement', 'Run the migration on staging only']);
    assert.equal(E.state('split-names').approvals.at(-1).target, 'staging');
    assert.match(E.json(['guard', 'check', 'supabase db push']).decision.hookSpecificOutput.permissionDecisionReason, /migration→staging/);
  } finally { E.done(); cleanup(dir); }
});
