// Scenario 04 — Frontend redesign: design alignment (Gate 3), component consistency, visual/accessibility validation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, cleanup, engine } from './_harness.mjs';

test('scenario 04: a registered mockup adds the design gate; approval needs the user\'s words; accessibility gate required', () => {
  const dir = makeRepo({ 'src/App.jsx': 'export default () => null;\n' });
  const E = engine(dir);
  try {
    const c = E.json(['delivery', 'classify', '--type', 'ui-redesign', '--size', 'standard', '--layers', 'frontend']);
    assert.equal(c.path, 'ui-redesign');
    assert.ok(c.phases.includes('04-design'));
    E.ok(['delivery', 'init', 'dashboard-redesign', '--type', 'ui-redesign', '--size', 'standard', '--layers', 'frontend']);
    assert.ok(!E.state('dashboard-redesign').gates.includes('design'));
    assert.equal(E.code(['approve', 'design', '--statement', 'ok']), 2, 'design is not a gate yet');
    E.ok(['artifact', 'add'], { name: 'Dashboard options A/B', type: 'design-mockup', path: '.anvilos/deliveries/dashboard-redesign/reports/mockup.html', origin: 'plan-canvas' });
    assert.ok(E.state('dashboard-redesign').gates.includes('design'));
    assert.notEqual(E.code(['approve', 'design']), 0, 'no statement → refused');
    E.ok(['approve', 'design', '--statement', 'Go with option B, the sidebar layout']);
    const q = E.json(['quality', 'evaluate', 'accessibility']);
    assert.equal(q.accessibility.required, true);
    assert.equal(q.accessibility.status, 'BLOCKED');
    E.ok(['evidence', 'record', '--actor', 'anvilos-quality:accessibility-reviewer'], { kind: 'review', gate: 'accessibility', summary: 'Keyboard, focus and contrast checked on the new dashboard', findings: [] });
    assert.equal(E.json(['quality', 'evaluate', 'accessibility']).accessibility.status, 'PASS');
  } finally { E.done(); cleanup(dir); }
});
