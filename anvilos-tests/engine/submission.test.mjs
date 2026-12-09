import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseCsv, checkSubmission } from '../../plugins/anvilos-core/engine/lib/submission.mjs';
import { makeRepo, cleanup, runEngine, readDelivery } from '../helpers/fixture.mjs';

const SAMPLE = 'id,label,score\n1,0,0.5\n2,1,0.5\n3,0,0.5\n';

test('parseCsv handles quotes, BOM, CRLF and a trailing newline', () => {
  assert.deepEqual(parseCsv('\uFEFFa,"b,c","d ""q"""\r\n1,2,3\r\n'), [['a', 'b,c', 'd "q"'], ['1', '2', '3']]);
  assert.deepEqual(parseCsv('a,b\n1,2'), [['a', 'b'], ['1', '2']]);
});

test('checkSubmission passes a conforming file', () => {
  const r = checkSubmission('id,label,score\n3,1,0.9\n1,0,0.1\n2,1,0.2\n', SAMPLE, {});
  assert.deepEqual(r, { ok: true, problems: [] });
});

test('checkSubmission tolerates BOM, CRLF and quoted commas', () => {
  const sample = 'id,note\r\n1,"a, b"\r\n2,"c"\r\n';
  const r = checkSubmission('\uFEFFid,note\r\n1,"x, y"\r\n2,z\r\n', sample, {});
  assert.equal(r.ok, true, r.problems.join('; '));
});

test('checkSubmission reports a header mismatch', () => {
  const r = checkSubmission('id,score,label\n1,0.1,0\n2,0.1,0\n3,0.1,0\n', SAMPLE, {});
  assert.equal(r.ok, false);
  assert.match(r.problems.join('\n'), /header/i);
});

test('checkSubmission reports a row count difference', () => {
  const r = checkSubmission('id,label,score\n1,0,0.1\n2,1,0.2\n', SAMPLE, {});
  assert.equal(r.ok, false);
  assert.match(r.problems.join('\n'), /row count: expected 3, found 2/i);
});

test('checkSubmission lists missing and extra IDs', () => {
  const r = checkSubmission('id,label,score\n1,0,0.1\n2,1,0.2\n9,1,0.3\n', SAMPLE, {});
  assert.equal(r.ok, false);
  const text = r.problems.join('\n');
  assert.match(text, /missing 1 id.*3/i);
  assert.match(text, /extra 1 id.*9/i);
});

test('checkSubmission uses --id-column when given', () => {
  const sample = 'a,key\n1,x\n2,y\n';
  assert.equal(checkSubmission('a,key\n7,y\n8,x\n', sample, { idColumn: 'key' }).ok, true);
  assert.equal(checkSubmission('a,key\n7,y\n8,z\n', sample, { idColumn: 'key' }).ok, false);
  assert.match(checkSubmission(sample, sample, { idColumn: 'nope' }).problems.join('\n'), /id column/i);
});

test('checkSubmission reports an empty cell', () => {
  const r = checkSubmission('id,label,score\n1,0,0.1\n2,,0.2\n3,1,0.3\n', SAMPLE, {});
  assert.equal(r.ok, false);
  assert.match(r.problems.join('\n'), /empty/i);
});

test('checkSubmission reports non-numeric in a numeric column', () => {
  const r = checkSubmission('id,label,score\n1,0,abc\n2,1,0.2\n3,1,0.3\n', SAMPLE, {});
  assert.equal(r.ok, false);
  assert.match(r.problems.join('\n'), /score.*numeric/i);
});

test('non-UTF-8 bytes are a problem', () => {
  const r = checkSubmission(Buffer.from([0x69, 0x64, 0x0a, 0xff, 0xfe, 0x0a]), SAMPLE, {});
  assert.equal(r.ok, false);
  assert.match(r.problems.join('\n'), /utf-8/i);
});

test('submission check CLI: exit codes, sample from the challenge, evidence', () => {
  const dir = makeRepo({ 'package.json': '{"name":"app"}' });
  try {
    const E = (args) => runEngine(args, { cwd: dir });
    writeFileSync(path.join(dir, 'sample.csv'), SAMPLE);
    writeFileSync(path.join(dir, 'good.csv'), 'id,label,score\n1,0,0.1\n2,1,0.2\n3,1,0.3\n');
    writeFileSync(path.join(dir, 'bad.csv'), 'id,label,score\n1,0,0.1\n');
    assert.equal(E(['challenge', 'start', 'Cup', '--deadline', '+3h', '--kind', 'prediction', '--metric', 'f1', '--sample', 'sample.csv']).status, 0);
    assert.equal(E(['submission', 'check']).status, 1);
    const ok = E(['submission', 'check', 'good.csv']);
    assert.equal(ok.status, 0, ok.stderr);
    const bad = E(['submission', 'check', 'bad.csv']);
    assert.equal(bad.status, 2);
    assert.match(bad.stdout + bad.stderr, /row count/i);
    const ev = readDelivery(dir, 'cup').evidence.filter(e => e.kind === 'artifact-check');
    assert.equal(ev.length, 2);
    assert.ok(ev[0].fingerprint);
  } finally { cleanup(dir); }
});

test('submission check without a challenge runs but records nothing', () => {
  const dir = makeRepo({ 'package.json': '{"name":"app"}' });
  try {
    writeFileSync(path.join(dir, 'sample.csv'), SAMPLE);
    writeFileSync(path.join(dir, 'good.csv'), SAMPLE);
    const r = runEngine(['submission', 'check', 'good.csv', '--sample', 'sample.csv'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout + r.stderr, /no active challenge/i);
  } finally { cleanup(dir); }
});

test('checkSubmission reports rows with too many or too few cells', () => {
  const r = checkSubmission('id,label,score\n1,0,0.5,extra\n2,1\n3,0,0.3\n', SAMPLE, {});
  assert.equal(r.ok, false);
  const text = r.problems.join('\n');
  assert.match(text, /row 2: expected 3 cells, found 4/i);
  assert.match(text, /row 3: expected 3 cells, found 2/i);
});

// --- final review fixes ---

test('problems are grouped by type with a count and the first few rows', () => {
  const N = 200000;
  const sample = 'id,label,score\n' + Array.from({ length: N }, (_, i) => `${i + 1},0,0.5`).join('\n') + '\n';
  const sub = 'id,label,score\n' + Array.from({ length: N }, (_, i) => `${i + 1},,0.5`).join('\n') + '\n';
  const r = checkSubmission(sub, sample, {});
  assert.equal(r.ok, false);
  assert.deepEqual(r.problems, [`empty cells in ${N} rows, e.g. rows 2, 3, 4 (column: label)`]);
  const wide = 'id,' + Array.from({ length: 5000 }, (_, i) => `c${i}`).join(',') + '\n1,' + Array(5000).fill('1').join(',') + '\n';
  const w = checkSubmission(wide, SAMPLE, {});
  assert.ok(w.problems.length <= 20 && w.problems.every(p => p.length <= 300), JSON.stringify(w.problems).length);
});

test('a failed check on a large file stores and prints a bounded summary', () => {
  const dir = makeRepo({ 'package.json': '{"name":"app"}' });
  try {
    const E = (args) => runEngine(args, { cwd: dir });
    const N = 50000;
    writeFileSync(path.join(dir, 'sample.csv'), 'id,label\n' + Array.from({ length: N }, (_, i) => `${i + 1},0`).join('\n') + '\n');
    writeFileSync(path.join(dir, 'bad.csv'), 'id,label,x\n' + Array.from({ length: N }, (_, i) => `${i + 1},,`).join('\n') + '\n');
    assert.equal(E(['challenge', 'start', 'Cup', '--deadline', '+3h', '--kind', 'prediction', '--metric', 'f1', '--sample', 'sample.csv']).status, 0);
    const bad = E(['submission', 'check', 'bad.csv']);
    assert.equal(bad.status, 2);
    assert.ok(bad.stdout.length < 4000, `stdout ${bad.stdout.length} bytes`);
    assert.match(bad.stdout, /empty cells in 50000 rows, e\.g\. rows 2, 3, 4/);
    const size = readFileSync(path.join(dir, '.anvilos', 'deliveries', 'cup', 'delivery.json'), 'utf8').length;
    assert.ok(size < 100000, `delivery.json ${size} bytes`);
  } finally { cleanup(dir); }
});
