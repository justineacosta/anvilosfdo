import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './helpers/fixture.mjs';

const WF = '.github/workflows/ci.yml';
const read = () => readFileSync(path.join(REPO_ROOT, WF), 'utf8');

test('CI workflow exists and runs on pull requests and pushes to main', () => {
  assert.ok(existsSync(path.join(REPO_ROOT, WF)), `${WF} missing`);
  const y = read();
  assert.match(y, /^on:\s*$/m);
  assert.match(y, /^\s{2}pull_request:/m);
  assert.match(y, /^\s{2}push:\s*\n\s{4}branches:\s*\[\s*main\s*\]/m);
});

test('CI runs on Linux for every supported Node line with Python, and runs validate, tests and evals', () => {
  const y = read();
  assert.ok(y.includes('runs-on: ubuntu-latest'), 'Linux runner');
  for (const os of ['windows-latest', 'macos-latest']) assert.ok(!y.includes(os), `${os}: CI is Linux-only by decision`);
  assert.match(y, /node:\s*\[\s*20\s*,\s*24\s*\]/);
  const min = JSON.parse(readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')).engines.node.replace(/[^\d]/g, '');
  assert.match(y, new RegExp(`node:\\s*\\[\\s*${min}\\b`), 'the matrix starts at the engines.node minimum');
  assert.match(y, /actions\/setup-python@/);
  for (const cmd of ['npm run validate', 'npm test', 'npm run evals']) assert.ok(y.includes(cmd), cmd);
  assert.match(y, /fail-fast:\s*false/);
});

test('CI checks out with the repository object format (SHA-256), which actions/checkout cannot fetch', () => {
  const y = read();
  assert.doesNotMatch(y, /uses:\s*actions\/checkout@/, 'actions/checkout initialises a SHA-1 repo and cannot fetch SHA-256 commits');
  const inits = y.match(/git init --object-format=sha256/g) || [];
  assert.equal(inits.length, 2, 'both jobs check out with --object-format=sha256');
  assert.match(y, /fetch --depth=1 origin "\$GITHUB_REF"/);
  assert.match(y, /http\.extraheader=/, 'the token is passed per command, not stored in the remote URL');
});

test('CI validates every plugin natively with the Claude Code CLI, with read-only permissions', () => {
  const y = read();
  assert.match(y, /npm install -g @anthropic-ai\/claude-code/);
  assert.match(y, /claude plugin validate/);
  assert.match(y, /for p in plugins\/\*\//);
  assert.match(y, /^permissions:\s*\n\s{2}contents:\s*read/m);
  assert.doesNotMatch(y, /secrets\./, 'CI needs no secrets');
});
