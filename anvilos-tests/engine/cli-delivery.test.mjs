import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { makeDir, cleanup, runEngine, readDelivery } from '../helpers/fixture.mjs';

const INIT = ['delivery', 'init', 'd1', '--title', 'T', '--request', 'R', '--type', 'bug-fix', '--size', 'small', '--risk', 'low'];

test('init creates delivery, sets active, prints json', () => {
  const dir = makeDir();
  try {
    const r = runEngine([...INIT, '--json'], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.json.deliveryId, 'd1');
    assert.equal(readFileSync(path.join(dir, '.anvilos', 'active'), 'utf8').trim(), 'd1');
    assert.equal(readDelivery(dir, 'd1').classification.size, 'small');
  } finally { cleanup(dir); }
});

test('init twice refuses with exit 2', () => {
  const dir = makeDir();
  try {
    assert.equal(runEngine(INIT, { cwd: dir }).status, 0);
    const r = runEngine(INIT, { cwd: dir });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /already exists/);
  } finally { cleanup(dir); }
});

test('--project flag targets another directory', () => {
  const dir = makeDir();
  const other = makeDir();
  try {
    assert.equal(runEngine([...INIT, '--project', dir], { cwd: other }).status, 0);
    assert.equal(readDelivery(dir, 'd1').deliveryId, 'd1');
  } finally { cleanup(dir); cleanup(other); }
});

test('unknown command exits 1 with help hint', () => {
  const dir = makeDir();
  try {
    const r = runEngine(['bogus'], { cwd: dir });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /--help/);
  } finally { cleanup(dir); }
});

test('commands without a delivery explain how to start one', () => {
  const dir = makeDir();
  try {
    const r = runEngine(['delivery', 'pause', '--reason', 'x'], { cwd: dir });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /delivery init/);
  } finally { cleanup(dir); }
});

test('pause/resume/cancel transition status and require --reason for pause and cancel', () => {
  const dir = makeDir();
  try {
    runEngine(INIT, { cwd: dir });
    assert.equal(runEngine(['delivery', 'pause'], { cwd: dir }).status, 1);
    assert.equal(runEngine(['delivery', 'pause', '--reason', 'lunch'], { cwd: dir }).status, 0);
    assert.equal(readDelivery(dir, 'd1').status, 'paused');
    assert.equal(runEngine(['delivery', 'resume'], { cwd: dir }).status, 0);
    assert.equal(readDelivery(dir, 'd1').status, 'in_progress');
    assert.equal(runEngine(['delivery', 'cancel'], { cwd: dir }).status, 1);
    assert.equal(runEngine(['delivery', 'cancel', '--reason', 'dropped'], { cwd: dir }).status, 0);
    assert.equal(readDelivery(dir, 'd1').status, 'cancelled');
  } finally { cleanup(dir); }
});

test('list and use', () => {
  const dir = makeDir();
  try {
    runEngine(INIT, { cwd: dir });
    runEngine(['delivery', 'init', 'd2', '--type', 'bug-fix', '--size', 'small'], { cwd: dir });
    const r = runEngine(['delivery', 'list', '--json'], { cwd: dir });
    assert.deepEqual(r.json.map(d => d.id).sort(), ['d1', 'd2']);
    assert.equal(runEngine(['delivery', 'use', 'd1'], { cwd: dir }).status, 0);
    assert.equal(readFileSync(path.join(dir, '.anvilos', 'active'), 'utf8').trim(), 'd1');
    assert.equal(runEngine(['delivery', 'use', 'nope'], { cwd: dir }).status, 1);
  } finally { cleanup(dir); }
});
