// Regression tests for the final whole-branch review findings (Critical 1–2, Important 3–10).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { makeRepo, makeDir, cleanup, writeFile, writeJson, runEngine, readDelivery, testCtx, ENGINE_LIB } from '../helpers/fixture.mjs';
import * as store from '../../plugins/anvilos-core/engine/lib/store.mjs';
import { redact } from '../../plugins/anvilos-core/engine/lib/redact.mjs';
import { classifyCommand, guardDecision } from '../../plugins/anvilos-core/engine/lib/guard.mjs';
import { listProjectFiles } from '../../plugins/anvilos-core/engine/lib/paths.mjs';
import { impact } from '../../plugins/anvilos-core/engine/lib/impact.mjs';

const INIT = (id) => ['delivery', 'init', id, '--type', 'bug-fix', '--size', 'small'];

// ---- Critical 1: lock gives mutual exclusion under real contention; no acknowledged write is lost
test('C1: concurrent mutations from many processes lose no acknowledged writes', async () => {
  const dir = makeDir();
  try {
    assert.equal(runEngine(INIT('stress'), { cwd: dir }).status, 0);
    const storeUrl = pathToFileURL(path.join(ENGINE_LIB, 'store.mjs')).href;
    const N = 6, PER = 25;
    const script = `import(${JSON.stringify(storeUrl)}).then(s=>{let ok=0;for(let i=0;i<${PER};i++){try{s.withLock(${JSON.stringify(dir)},'stress',()=>{const st=s.load(${JSON.stringify(dir)},'stress');st.issues.push('x');s.save(${JSON.stringify(dir)},st,{event:'t'},{now:()=>new Date().toISOString(),actor:'t'});});ok++;}catch(e){console.error(e.message)}}console.log('OK '+ok)})`;
    const runs = await Promise.all(Array.from({ length: N }, () => new Promise((resolve) => {
      const c = spawn(process.execPath, ['-e', script], { stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '', err = '';
      c.stdout.on('data', d => { out += d; });
      c.stderr.on('data', d => { err += d; });
      c.on('close', () => resolve({ ok: Number((/OK (\d+)/.exec(out) || [0, 0])[1]), err }));
    })));
    const acknowledged = runs.reduce((n, r) => n + r.ok, 0);
    const persisted = readDelivery(dir, 'stress').issues.length;
    assert.equal(persisted, acknowledged, `acknowledged ${acknowledged} but persisted ${persisted}; errors: ${runs.map(r => r.err).join('|').slice(0, 400)}`);
    assert.equal(acknowledged, N * PER, `all writes should succeed within the bounded wait: ${runs.map(r => r.err).join('|').slice(0, 400)}`);
  } finally { cleanup(dir); }
});

test('C1: an empty or freshly created lock is not treated as stale', () => {
  const dir = makeDir();
  try {
    runEngine(INIT('d1'), { cwd: dir });
    const p = store.paths(dir, 'd1');
    mkdirSync(p.lock, { recursive: true });
    assert.throws(() => store.withLock(dir, 'd1', () => 'ran', { waitMs: 150 }), /locked/);
    assert.ok(existsSync(p.lock), 'someone else\'s fresh lock must not be removed');
  } finally { cleanup(dir); }
});

// ---- Critical 2: deliveryId must match its folder
test('C2: a delivery.json whose deliveryId does not match its folder is refused and nothing is overwritten', () => {
  const dir = makeDir();
  try {
    runEngine(INIT('d1'), { cwd: dir });
    runEngine(INIT('d2'), { cwd: dir });
    const f1 = path.join(dir, '.anvilos/deliveries/d1/delivery.json');
    const f2 = path.join(dir, '.anvilos/deliveries/d2/delivery.json');
    writeFileSync(f1, readFileSync(f1, 'utf8').replace('"deliveryId": "d1"', '"deliveryId": "d2"'));
    const before2 = readFileSync(f2, 'utf8');
    const r = runEngine(['delivery', 'pause', '--reason', 'x', '--delivery', 'd1'], { cwd: dir });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /deliveryId/);
    assert.match(r.stderr, /d1[\\/]delivery\.json/);
    assert.equal(readFileSync(f2, 'utf8'), before2);
  } finally { cleanup(dir); }
});

// ---- Important 3: no editing a task's kind/verification/ownedPaths after it has started
test('I3: a started task cannot be edited to drop its verification', () => {
  const dir = makeRepo({ 'src/a.js': 'broken' });
  try {
    runEngine(INIT('d1'), { cwd: dir });
    writeJson(dir, 't.json', { title: 't', owner: 'dev', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: ['node -e process.exit(1)'] });
    runEngine(['task', 'add', '--input', 't.json'], { cwd: dir });
    runEngine(['task', 'start', 'T-001'], { cwd: dir });
    writeJson(dir, 'r.json', { status: 'complete', filesChanged: ['src/a.js'] });
    runEngine(['task', 'submit', 'T-001', '--result', 'r.json'], { cwd: dir });
    writeJson(dir, 'p.json', { kind: 'docs', verification: [] });
    const u = runEngine(['task', 'update', 'T-001', '--input', 'p.json'], { cwd: dir });
    assert.equal(u.status, 2);
    assert.match(u.stderr, /cancel/);
    assert.equal(runEngine(['task', 'complete', 'T-001'], { cwd: dir }).status, 2);
    writeJson(dir, 'ok.json', { title: 'renamed' });
    assert.equal(runEngine(['task', 'update', 'T-001', '--input', 'ok.json'], { cwd: dir }).status, 0, 'non-verification fields stay editable');
  } finally { cleanup(dir); }
});

// ---- Important 4: --req only accepts requirements; null-fingerprint evidence never satisfies a task
test('I4: --req refuses task ids; evidence without a fingerprint cannot complete a task', () => {
  const dir = makeRepo({ 'src/a.js': 'a' });
  try {
    runEngine(INIT('d1'), { cwd: dir });
    writeJson(dir, 't.json', { title: 't', owner: 'dev', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: ['node -e 0'] });
    runEngine(['task', 'add', '--input', 't.json'], { cwd: dir });
    const r = runEngine(['evidence', 'run', '--req', 'T-001', '--', 'node', '-e', '0'], { cwd: dir });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /--req/);
    // Even if such evidence exists (older records), a null fingerprint counts as stale.
    runEngine(['task', 'start', 'T-001'], { cwd: dir });
    writeJson(dir, 'r.json', { status: 'complete', filesChanged: ['src/a.js'] });
    runEngine(['task', 'submit', 'T-001', '--result', 'r.json'], { cwd: dir });
    const f = path.join(dir, '.anvilos/deliveries/d1/delivery.json');
    const s = JSON.parse(readFileSync(f, 'utf8'));
    s.evidence.push({ id: 'EV-001', kind: 'test', command: ['node', '-e', '0'], verificationKey: 'node -e 0', exitCode: 0, result: 'executed-passed', relatesTo: ['T-001'], fingerprint: null, producedBy: 'x', at: 'x' });
    writeFileSync(f, JSON.stringify(s));
    const c = runEngine(['task', 'complete', 'T-001'], { cwd: dir });
    assert.equal(c.status, 2);
    assert.match(c.stderr, /stale/);
  } finally { cleanup(dir); }
});

// ---- Important 5: redaction covers common formats
test('I5: redaction covers JSON keys, provider tokens, JWTs, Basic auth and more key names', () => {
  const cases = [
    ['{"password":"hunter2"}', 'hunter2'],
    ['{"apiKey": "abcd1234efgh"}', 'abcd1234efgh'],
    ['sk_live_' + 'a'.repeat(24), 'sk_live_' + 'a'.repeat(24)],
    ['glpat-' + 'b'.repeat(20), 'glpat-' + 'b'.repeat(20)],
    ['AIza' + 'c'.repeat(35), 'AIza' + 'c'.repeat(35)],
    ['npm_' + 'd'.repeat(36), 'npm_' + 'd'.repeat(36)],
    // Fake JWT assembled at runtime so secret scanners don't flag the fixture: {"alg":"HS256"}.{"sub":"1"}.<not a signature>
    [['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxIn0', 'sig_nature-xyz'].join('.'), 'eyJzdWIiOiIxIn0'],
    ['Authorization: Basic dXNlcjpwYXNz', 'dXNlcjpwYXNz'],
    ['DB_PASS=s3cretvalue', 's3cretvalue'],
    ['AWS_CREDENTIALS=abc123xyz', 'abc123xyz'],
  ];
  for (const [input, secret] of cases) assert.ok(!redact(input).includes(secret), `${input} → ${redact(input)}`);
  assert.equal(redact('compass: north'), 'compass: north', 'no false positive on words containing "pass"');
});

// ---- Important 6: .env files are never read by impact/listing
test('I6: project listing and impact never read or report .env files', () => {
  const plain = makeDir();
  const repo = makeRepo({ 'pay.js': 'const stripe = 1;\n', '.env.example': 'STRIPE=\n' });
  try {
    writeFile(plain, '.env', 'stripe_live = "sk_live_' + 'z'.repeat(24) + '"\n');
    writeFile(plain, 'pay.js', 'const stripe = 1;\n');
    assert.deepEqual(listProjectFiles(plain), ['pay.js']);
    const r = impact(plain, null, ['stripe']);
    assert.ok(!JSON.stringify(r).includes('sk_live_'), JSON.stringify(r.references));
    writeFile(repo, '.env', 'stripe_live = "sk_live_' + 'z'.repeat(24) + '"\n');
    assert.ok(!listProjectFiles(repo).includes('.env'));
    assert.ok(listProjectFiles(repo).includes('.env.example'));
    const g = impact(repo, null, ['stripe']);
    assert.ok(!g.references.some(x => x.file === '.env'), JSON.stringify(g.references));
  } finally { cleanup(plain); cleanup(repo); }
});

// ---- Important 7: recording waits for a busy lock instead of discarding the run
test('I7: withLock waits (bounded) for a lock held briefly by another process', async () => {
  const dir = makeDir();
  try {
    runEngine(INIT('d1'), { cwd: dir });
    const storeUrl = pathToFileURL(path.join(ENGINE_LIB, 'store.mjs')).href;
    const holder = spawn(process.execPath, ['-e', `import(${JSON.stringify(storeUrl)}).then(s=>s.withLock(${JSON.stringify(dir)},'d1',()=>{console.log('HELD');const t=Date.now();while(Date.now()-t<700){}}))`], { stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((resolve) => holder.stdout.on('data', d => { if (String(d).includes('HELD')) resolve(); }));
    const r = runEngine(['budget', 'dispatch', '--agent', 'a'], { cwd: dir });
    await new Promise(resolve => holder.on('close', resolve));
    assert.equal(r.status, 0, r.stderr);
    assert.equal(readDelivery(dir, 'd1').budget.used.agentDispatches, 1);
  } finally { cleanup(dir); }
});

// ---- Important 8: guard covers obvious dangerous commands and the PowerShell tool
test('I8: guard flags additional obvious dangerous commands', () => {
  for (const c of ['git push origin +main', 'git push --mirror', 'git push origin --delete main', 'rm -rf .', 'rm -rf ./*', 'rm --recursive --force /', 'aws s3 rm s3://b --recursive', 'firebase deploy', 'wrangler deploy', 'gcloud run deploy api', 'git push heroku main', 'Remove-Item -Recurse -Force C:\\', 'git checkout -- .', 'source .env', 'Get-Content .env']) {
    assert.ok(classifyCommand(c, []).sensitive, c);
  }
  for (const c of ['rm -rf ./dist', 'git push origin feat/x', 'Remove-Item -Recurse -Force .\\dist', 'git checkout -- src/a.js', 'npm run build']) {
    assert.ok(!classifyCommand(c, []).sensitive, c);
  }
});

test('I8: guard handles the PowerShell tool and hooks.json registers it', () => {
  const dir = makeDir();
  try {
    const out = guardDecision({ tool_name: 'PowerShell', tool_input: { command: 'npm publish' }, cwd: dir });
    assert.equal(out.hookSpecificOutput.permissionDecision, 'ask');
    const hooks = JSON.parse(readFileSync(path.join(ENGINE_LIB, '..', '..', 'hooks', 'hooks.json'), 'utf8')).hooks.PreToolUse;
    assert.ok(hooks.some(h => h.matcher.split('|').includes('PowerShell')));
  } finally { cleanup(dir); }
});

// ---- Important 9: empty ownedPaths overlaps everything for writers
test('I9: a writer task with empty ownedPaths conflicts with any active writer', () => {
  const dir = makeDir();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'feature', '--size', 'standard'], { cwd: dir });
    writeJson(dir, 'a.json', { title: 'a', owner: 'dev', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: ['x'] });
    writeJson(dir, 'b.json', { title: 'b', owner: 'dev', kind: 'implementation', ownedPaths: [], acceptance: ['a'], verification: ['x'] });
    runEngine(['task', 'add', '--input', 'a.json'], { cwd: dir });
    runEngine(['task', 'add', '--input', 'b.json'], { cwd: dir });
    assert.equal(runEngine(['task', 'start', 'T-001'], { cwd: dir }).status, 0);
    assert.equal(runEngine(['task', 'start', 'T-002'], { cwd: dir }).status, 2);
  } finally { cleanup(dir); }
});

// ---- Important 10: a negative review verdict fails the gate even without findings
test('I10: changes-requested review fails the gate; a later approving review clears it', () => {
  const dir = makeDir();
  try {
    runEngine(['delivery', 'init', 'd1', '--type', 'feature', '--size', 'standard'], { cwd: dir });
    writeJson(dir, 't.json', { title: 't', owner: 'dev', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['a'], verification: ['x'] });
    runEngine(['task', 'add', '--input', 't.json'], { cwd: dir });
    assert.notEqual(runEngine(['evidence', 'record', '--input', '-'], { cwd: dir, input: JSON.stringify({ kind: 'review', gate: 'code-review', summary: 's', producedBy: 'rev', relatesTo: ['T-001'], result: 'banana' }) }).status, 0, 'unknown review results are refused');
    runEngine(['evidence', 'record', '--input', '-'], { cwd: dir, input: JSON.stringify({ kind: 'review', gate: 'code-review', summary: 'needs work', producedBy: 'rev', relatesTo: ['T-001'], result: 'changes-requested', findings: [] }) });
    let g = runEngine(['quality', 'evaluate', 'code-review', '--json'], { cwd: dir }).json['code-review'];
    assert.equal(g.status, 'FAILED', JSON.stringify(g));
    runEngine(['evidence', 'record', '--input', '-'], { cwd: dir, input: JSON.stringify({ kind: 'review', gate: 'code-review', summary: 'fixed', producedBy: 'rev', relatesTo: ['T-001'], result: 'approved', findings: [] }) });
    g = runEngine(['quality', 'evaluate', 'code-review', '--json'], { cwd: dir }).json['code-review'];
    assert.equal(g.status, 'PASS', JSON.stringify(g));
  } finally { cleanup(dir); }
});
