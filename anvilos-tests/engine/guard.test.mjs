import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDir, cleanup, writeJson, runEngine } from '../helpers/fixture.mjs';
import { classifyCommand, guardDecision } from '../../plugins/anvilos-core/engine/lib/guard.mjs';

const SENSITIVE = ['vercel deploy --prod', 'vercel --prod', 'netlify deploy --dir=dist --prod', 'fly deploy', 'kubectl apply -f k8s/', 'helm upgrade api ./chart', 'terraform destroy', 'terraform apply -auto-approve', 'pulumi up', 'npm publish', 'pnpm publish --access public', 'gh release create v1.0.0', 'docker push org/app:latest', 'git push -f origin main', 'git push --force origin main', 'git reset --hard HEAD~3', 'git clean -fdx', 'supabase db push', 'prisma migrate deploy', 'RAILS_ENV=production bin/rails db:migrate', 'psql -c "DROP TABLE users;"', 'rm -rf ~/', 'rm -rf /', 'rm -rf ../other-project', 'cat .env', 'type .env.local', 'aws s3 rb s3://bucket --force && aws s3api delete-bucket --bucket x'];
const SAFE = ['npm test', 'git push origin feat/x', 'rm -rf ./dist', 'rm -rf node_modules', 'vercel deploy', 'git status', 'cat .env.example', 'npx prisma migrate dev', 'terraform plan', 'kubectl get pods', 'echo deploy --prod is risky'];

for (const c of SENSITIVE) test(`sensitive: ${c}`, () => assert.ok(classifyCommand(c, []).sensitive, c));
for (const c of SAFE.slice(0, -1)) test(`not sensitive: ${c}`, () => assert.ok(!classifyCommand(c, []).sensitive, c));

test('classification names a class and rule', () => {
  const r = classifyCommand('terraform destroy', []);
  assert.equal(r.class, 'infra');
  assert.match(r.rule, /terraform/);
});

test('extra project patterns are honored', () => {
  assert.ok(!classifyCommand('make release', []).sensitive);
  const r = classifyCommand('make release', ['\\bmake\\s+release\\b']);
  assert.ok(r.sensitive);
  assert.equal(r.class, 'custom');
});

test('guard output is ask, never allow/deny, and names release gate status', () => {
  const dir = makeDir();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
    const out = guardDecision({ tool_name: 'Bash', tool_input: { command: 'vercel deploy --prod' }, cwd: dir });
    assert.equal(out.hookSpecificOutput.hookEventName, 'PreToolUse');
    assert.equal(out.hookSpecificOutput.permissionDecision, 'ask');
    assert.match(out.hookSpecificOutput.permissionDecisionReason, /deploy/);
    assert.match(out.hookSpecificOutput.permissionDecisionReason, /release gate NOT approved/);
    assert.match(out.hookSpecificOutput.permissionDecisionReason, /readiness NOT READY/);
    assert.equal(guardDecision({ tool_name: 'Bash', tool_input: { command: 'npm test' }, cwd: dir }), null);
    assert.equal(guardDecision({ tool_name: 'Read', tool_input: { file_path: '.env' }, cwd: dir }), null);
    const none = guardDecision({ tool_name: 'Bash', tool_input: { command: 'npm publish' }, cwd: makeDir() });
    assert.match(none.hookSpecificOutput.permissionDecisionReason, /No active Anvilos delivery/);
  } finally { cleanup(dir); }
});

test('guard uses project extra patterns from config', () => {
  const dir = makeDir();
  try {
    writeJson(dir, '.anvilos/config.json', { sensitiveOperations: { extraPatterns: ['\\bmake\\s+release\\b'] } });
    assert.equal(guardDecision({ tool_name: 'Bash', tool_input: { command: 'make release' }, cwd: dir }).hookSpecificOutput.permissionDecision, 'ask');
  } finally { cleanup(dir); }
});

test('cli: guard check', () => {
  const dir = makeDir();
  try {
    const r = runEngine(['guard', 'check', 'git push --force', '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.json.classification.class, 'force-push');
    assert.equal(r.json.decision.hookSpecificOutput.permissionDecision, 'ask');
  } finally { cleanup(dir); }
});
