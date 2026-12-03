import test from 'node:test';
import assert from 'node:assert/strict';
import { redact } from '../../plugins/anvilos-core/engine/lib/redact.mjs';

test('redacts known token shapes', () => {
  const tokens = ['AKIAABCDEFGHIJKLMNOP', 'ghp_' + 'a'.repeat(36), 'github_pat_' + 'b'.repeat(22), 'sk-' + 'c'.repeat(24), 'xoxb-1234567890-abc', 'Bearer abcdefghijkl'];
  for (const s of tokens) assert.ok(!redact(`x ${s} y`).includes(s), s);
});

test('redacts key=value secrets but keeps key', () => {
  assert.equal(redact('API_KEY=abc123'), 'API_KEY=[REDACTED]');
  assert.equal(redact('password: hunter2'), 'password: [REDACTED]');
});

test('redacts URL credentials and private key blocks', () => {
  assert.equal(redact('postgres://u:p@h/db'), 'postgres://[REDACTED]@h/db');
  const block = '-----BEGIN RSA PRIVATE KEY-----\nMIIabc\n-----END RSA PRIVATE KEY-----';
  assert.equal(redact(`k\n${block}\nz`), 'k\n[REDACTED PRIVATE KEY]\nz');
});

test('leaves ordinary text alone', () => {
  const t = 'ok 1 - tests pass\n# pass 12\nTOKEN_COUNT is a variable name';
  assert.equal(redact(t), t);
});
