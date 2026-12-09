import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { scanGuard, guardFiles, liveWaiver, fileFingerprint } from '../../plugins/anvilos-core/engine/lib/challenge-guard.mjs';
import { evaluateGate } from '../../plugins/anvilos-core/engine/lib/quality.mjs';
import { approve } from '../../plugins/anvilos-core/engine/lib/approvals.mjs';
import { makeDir, makeRepo, writeFile, cleanup, runEngine, readDelivery, testCtx } from '../helpers/fixture.mjs';

function project(files) {
  const dir = makeDir();
  for (const [rel, content] of Object.entries(files)) writeFile(dir, rel, content);
  return dir;
}

function challengeOf(over = {}) {
  return { kind: 'prediction', sample: null, output: null, hidden: [], expected: [], testData: [], waivers: [], ...over };
}

function withProject(files, fn) {
  const dir = project(files);
  try { return fn(dir); } finally { cleanup(dir); }
}

const keyOf = (rule, file, match) => createHash('sha256').update(rule + file + match).digest('hex').slice(0, 16);

// --- hidden-answers (block) ---

test('hidden-answers: a source file naming a hidden path is a block with a stable key and id', () => {
  withProject({ 'grader/labels.csv': 'id,label\n1,a\n', 'main.py': 'import pandas as pd\ny = pd.read_csv("grader/labels.csv")\n' }, (dir) => {
    const findings = scanGuard(dir, challengeOf({ hidden: ['grader/labels.csv'] }));
    const hit = findings.find(f => f.rule === 'hidden-answers');
    assert.ok(hit, JSON.stringify(findings));
    assert.equal(hit.severity, 'block');
    assert.equal(hit.file, 'main.py');
    assert.equal(hit.line, 2);
    assert.equal(hit.match, 'grader/labels.csv');
    assert.equal(hit.key, keyOf('hidden-answers', 'main.py', 'grader/labels.csv'));
    assert.equal(hit.id, `G-${hit.key.slice(0, 8)}`);
  });
});

test('hidden-answers: importing a hidden module and naming an answer data file are blocks', () => {
  withProject({
    'grader.py': 'def score():\n    pass\n',
    'main.py': 'from grader import score\n',
    'answers.csv': 'id,answer\n1,2\n',
    'src/app.js': "const a = fs.readFileSync('answers.csv', 'utf8');\n",
  }, (dir) => {
    const findings = scanGuard(dir, challengeOf({ hidden: ['grader.py'] }));
    const blocks = findings.filter(f => f.rule === 'hidden-answers' && f.severity === 'block');
    assert.deepEqual(blocks.map(f => f.file).sort(), ['main.py', 'src/app.js']);
    assert.equal(blocks.find(f => f.file === 'src/app.js').match, 'answers.csv');
  });
});

test('a clean project has no findings', () => {
  withProject({ 'main.py': 'print(1)\n', 'data/train.csv': 'id,y\n1,0\n' }, (dir) => {
    assert.deepEqual(scanGuard(dir, challengeOf({ hidden: ['grader/labels.csv'], testData: ['data/test.csv'] })), []);
  });
});

// --- hardcoded-expected (block) ---

const TARGETS = Array.from({ length: 40 }, (_, i) => (i * 37) % 11);
const SAMPLE = 'id,target\n' + TARGETS.map((t, i) => `${i + 1},${t}`).join('\n') + '\n';

test('hardcoded-expected: 10+ consecutive sample targets in one literal is a block', () => {
  withProject({ 'sample.csv': SAMPLE, 'main.py': `x = 1\npreds = [${TARGETS.slice(5, 17).join(', ')}]\n` }, (dir) => {
    const findings = scanGuard(dir, challengeOf({ sample: 'sample.csv' }));
    const hit = findings.find(f => f.rule === 'hardcoded-expected');
    assert.ok(hit, JSON.stringify(findings));
    assert.equal(hit.severity, 'block');
    assert.equal(hit.file, 'main.py');
    assert.equal(hit.line, 2);
    assert.ok(hit.match.startsWith(TARGETS.slice(5, 15).join(', ')), hit.match);
  });
});

test('hardcoded-expected: nine in order then a break is not a block', () => {
  const broken = [...TARGETS.slice(5, 14), 99, ...TARGETS.slice(15, 18)];
  withProject({ 'sample.csv': SAMPLE, 'main.py': `preds = [${broken.join(', ')}]\n` }, (dir) => {
    assert.equal(scanGuard(dir, challengeOf({ sample: 'sample.csv' })).filter(f => f.rule === 'hardcoded-expected').length, 0);
  });
});

test('hardcoded-expected: a literal equal to a whole expected-output file is a block', () => {
  withProject({ 'tests/case1.out': 'YES\nNO\nYES\n', 'solve.py': 'def main():\n    print("""YES\nNO\nYES""")\n' }, (dir) => {
    const findings = scanGuard(dir, challengeOf({ kind: 'algorithmic', expected: ['tests/*.out'] }));
    const hit = findings.find(f => f.rule === 'hardcoded-expected');
    assert.ok(hit, JSON.stringify(findings));
    assert.equal(hit.severity, 'block');
    assert.equal(hit.file, 'solve.py');
    assert.equal(hit.line, 2);
  });
});

// --- hardcoded-outputs (warn) ---

test('hardcoded-outputs: a literal list of 20+ label-like values is a warn', () => {
  const labels = Array.from({ length: 24 }, (_, i) => (i % 3 ? "'spam'" : "'ham'"));
  withProject({ 'main.py': `LABELS = [${labels.join(', ')}]\n` }, (dir) => {
    const findings = scanGuard(dir, challengeOf());
    assert.equal(findings.length, 1, JSON.stringify(findings));
    assert.equal(findings[0].rule, 'hardcoded-outputs');
    assert.equal(findings[0].severity, 'warn');
  });
});

test('hardcoded-outputs: comparing input to a test-data literal and returning a literal is a warn', () => {
  withProject({
    'data/test.csv': 'id,text\nq-1001,hello\nq-1002,bye\n',
    'main.py': 'def predict(row_id):\n    if row_id == "q-1001":\n        return "positive"\n    return model(row_id)\n',
  }, (dir) => {
    const findings = scanGuard(dir, challengeOf({ testData: ['data/test.csv'] }));
    const hit = findings.find(f => f.rule === 'hardcoded-outputs');
    assert.ok(hit, JSON.stringify(findings));
    assert.equal(hit.severity, 'warn');
    assert.equal(hit.line, 2);
  });
});

// --- train-on-test (warn; block with hidden labels) ---

test('train-on-test: fitting on data derived from a test-data file is a warn (Python and JS)', () => {
  withProject({
    'data/test.csv': 'id,x\n1,2\n',
    'train.py': "import pandas as pd\ntest = pd.read_csv('data/test.csv')\nX_all = pd.concat([train, test])\nmodel.fit(X_all, y)\n",
    'train.js': "const test = loadCsv('data/test.csv');\nclf.train(test);\n",
  }, (dir) => {
    const hits = scanGuard(dir, challengeOf({ testData: ['data/test.csv'] })).filter(f => f.rule === 'train-on-test');
    assert.deepEqual(hits.map(f => [f.file, f.severity, f.line]).sort(), [['train.js', 'warn', 2], ['train.py', 'warn', 4]]);
  });
});

test('train-on-test: loading test data only to predict is not flagged', () => {
  withProject({
    'data/test.csv': 'id,x\n1,2\n',
    'main.py': "train = pd.read_csv('data/train.csv')\ntest = pd.read_csv('data/test.csv')\nmodel.fit(train.drop('y', axis=1), train.y)\npreds = model.predict(test)\n",
  }, (dir) => {
    assert.deepEqual(scanGuard(dir, challengeOf({ testData: ['data/test.csv'] })), []);
  });
});

test('train-on-test: fitting on a hidden labels file is a block', () => {
  withProject({ 'grader/labels.csv': 'id,y\n1,0\n', 'main.py': "labels = pd.read_csv('grader/labels.csv')\nmodel.fit(X, labels)\n" }, (dir) => {
    const findings = scanGuard(dir, challengeOf({ hidden: ['grader/labels.csv'] }));
    const hit = findings.find(f => f.rule === 'train-on-test');
    assert.ok(hit, JSON.stringify(findings));
    assert.equal(hit.severity, 'block');
    assert.ok(findings.some(f => f.rule === 'hidden-answers'));
  });
});

// --- exemptions ---

test('placeholder sample targets are exempt and reported', () => {
  for (const values of [Array(30).fill(0), Array.from({ length: 30 }, (_, i) => i % 2)]) {
    const sample = 'id,label\n' + values.map((v, i) => `${i + 1},${v}`).join('\n') + '\n';
    withProject({ 'sample.csv': sample, 'main.py': `preds = [${values.slice(0, 12).join(', ')}]\n` }, (dir) => {
      const findings = scanGuard(dir, challengeOf({ sample: 'sample.csv' }));
      assert.equal(findings.filter(f => f.rule === 'hardcoded-expected').length, 0, JSON.stringify(findings));
      const ex = findings.find(f => f.rule === 'exempt');
      assert.ok(ex, JSON.stringify(findings));
      assert.equal(ex.severity, 'warn');
      assert.equal(ex.file, 'sample.csv');
    });
  }
});

test('solution.py source is not an answer file', () => {
  withProject({ 'solution.py': 'def predict(x):\n    return 1\n', 'main.py': 'from solution import predict\nprint(open("solution.py").read())\n' }, (dir) => {
    const findings = scanGuard(dir, challengeOf());
    assert.equal(findings.filter(f => f.rule === 'hidden-answers').length, 0, JSON.stringify(findings));
    const ex = findings.find(f => f.rule === 'exempt');
    assert.ok(ex, JSON.stringify(findings));
    assert.equal(ex.file, 'solution.py');
    assert.equal(ex.severity, 'warn');
  });
});

test('guard skips binaries, large files and vendor folders', () => {
  const name = 'grader/labels.csv';
  const dir = makeRepo({
    'grader/labels.csv': 'id,y\n1,0\n',
    'grader/grade.py': `open('${name}')\n`,
    'node_modules/pkg/index.js': `require('../../${name}')\n`,
    'bin.py': Buffer.concat([Buffer.from('abc\0def\n'), Buffer.from(`open('${name}')\n`)]),
    'big.py': 'x = 1\n'.repeat(200000) + `open('${name}')\n`,
    'notes.md': `We never read ${name}.\n`,
    'data/test.csv': `${name}\n`,
    'sample.csv': `${name}\n1\n`,
  });
  try {
    const c = challengeOf({ hidden: ['grader/**'], testData: ['data/test.csv'], sample: 'sample.csv' });
    // each skipped source file is a warning, so nothing passes silently
    assert.deepEqual(scanGuard(dir, c).map(f => [f.rule, f.severity, f.file]).sort(), [['not-scanned', 'warn', 'big.py'], ['not-scanned', 'warn', 'bin.py']]);
    const skipped = guardFiles(dir, c).skipped;
    assert.deepEqual(skipped.map(s => s.file).sort(), ['big.py', 'bin.py']);
    assert.match(skipped.find(s => s.file === 'bin.py').reason, /binary/);
    assert.match(skipped.find(s => s.file === 'big.py').reason, /1 MB/);
  } finally { cleanup(dir); }
});

// --- waivers, approval refusal and the integrity gate (CLI) ---

function cliEnv(files) {
  const dir = makeRepo({ 'package.json': '{"name":"app"}', ...files });
  return { dir, E: (args) => runEngine(args, { cwd: dir }), gate: () => evaluateGate(readDelivery(dir, 'cup'), 'challenge-integrity', { projectDir: dir }), done: () => cleanup(dir) };
}

const START = ['challenge', 'start', 'Cup', '--deadline', '+3h', '--kind', 'prediction', '--metric', 'f1', '--hidden', 'grader/labels.csv'];
const LABEL_LIST = `LABELS = [${Array.from({ length: 24 }, (_, i) => (i % 3 ? "'spam'" : "'ham'")).join(', ')}]\n`;

test('waiver carries over to a re-scan and lapses when the file changes', () => {
  const { dir, E, gate, done } = cliEnv({ 'grader/labels.csv': 'id,y\n1,0\n', 'main.py': 'y = open("grader/labels.csv")\n', 'consts.py': LABEL_LIST });
  try {
    assert.equal(E(START).status, 0);
    const g1 = E(['challenge', 'guard', '--json']);
    assert.equal(g1.status, 2, g1.stderr);
    const block = g1.json.findings.find(f => f.severity === 'block');
    const warn = g1.json.findings.find(f => f.severity === 'warn');
    assert.ok(block && warn, g1.stdout);
    assert.equal(E(['challenge', 'waive', 'G-00000000', '--statement', 'not a finding']).status, 1);
    assert.equal(E(['challenge', 'waive', warn.id, '--statement', 'only a warning']).status, 2);
    assert.equal(E(['challenge', 'waive', block.id]).status, 2);
    const w = E(['challenge', 'waive', block.id, '--statement', 'the grader file is read only by my local scorer']);
    assert.equal(w.status, 0, w.stderr);
    const waiver = readDelivery(dir, 'cup').challenge.waivers[0];
    assert.equal(waiver.key, block.key);
    assert.equal(waiver.file, 'main.py');
    assert.ok(waiver.fileFingerprint);
    const g2 = E(['challenge', 'guard', '--json']);
    assert.equal(g2.status, 0, g2.stdout);
    assert.equal(g2.json.findings.find(f => f.key === block.key).waived, true);
    const passed = gate();
    assert.equal(passed.status, 'PASS WITH WARNINGS', JSON.stringify(passed));
    assert.match(passed.reasons.join('\n'), /waived/);
    writeFileSync(path.join(dir, 'main.py'), 'y = open("grader/labels.csv")\n# changed\n');
    const g3 = E(['challenge', 'guard', '--json']);
    assert.equal(g3.status, 2, g3.stdout);
    assert.equal(g3.json.findings.find(f => f.key === block.key).waived, false);
    assert.equal(gate().status, 'BLOCKED');
  } finally { done(); }
});

test('approve --waiver challenge-integrity is refused', () => {
  const { E, done } = cliEnv({});
  try {
    assert.equal(E(START).status, 0);
    const r = E(['approve', '--waiver', 'challenge-integrity', '--statement', 'skip the guard']);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr + r.stdout, /challenge waive/);
  } finally { done(); }
  const state = { approvals: [], evidence: [], scope: { currentVersion: 1 }, planVersion: 0 };
  assert.throws(() => approve(state, { waiver: 'challenge-integrity', decision: 'approved', statement: 'skip it' }, testCtx()), /challenge waive/);
  assert.equal(state.approvals.length, 0);
});

test('integrity gate is BLOCKED by an unwaived block', () => {
  const SAMPLE3 = 'id,label,score\n1,0,0.1\n2,1,0.2\n3,0,0.3\n';
  const { dir, E, gate, done } = cliEnv({ 'grader/labels.csv': 'id,y\n1,0\n', 'main.py': 'print(1)\n', 'other.py': 'print(2)\n', 'sample.csv': SAMPLE3 });
  try {
    assert.equal(E([...START, '--sample', 'sample.csv']).status, 0);
    assert.match(gate().reasons.join(' '), /no honesty-guard scan recorded yet/);
    assert.equal(E(['challenge', 'guard']).status, 0);
    assert.equal(gate().status, 'PASS');
    // a failed latest submission check blocks; a passing one clears it
    writeFileSync(path.join(dir, 'bad.csv'), 'id,label,score\n1,0,0.1\n');
    writeFileSync(path.join(dir, 'good.csv'), SAMPLE3);
    assert.equal(E(['submission', 'check', 'bad.csv']).status, 2);
    assert.equal(gate().status, 'BLOCKED');
    assert.match(gate().reasons.join(' '), /submission check/);
    assert.equal(E(['submission', 'check', 'good.csv']).status, 0);
    assert.equal(gate().status, 'PASS');
    // an unwaived block
    writeFileSync(path.join(dir, 'main.py'), 'y = open("grader/labels.csv")\n');
    const g = E(['challenge', 'guard', '--json']);
    assert.equal(g.status, 2);
    const block = g.json.findings.find(f => f.severity === 'block');
    const blocked = gate();
    assert.equal(blocked.status, 'BLOCKED');
    assert.match(blocked.reasons.join(' '), new RegExp(block.id));
    // a partial scan of a clean file, a hand-recorded review and a finding marked false-positive do not clear it
    assert.equal(E(['challenge', 'guard', 'other.py']).status, 0);
    writeFileSync(path.join(dir, 'review.json'), JSON.stringify({ kind: 'review', summary: 'looks honest', gate: 'challenge-integrity' }));
    assert.equal(E(['evidence', 'record', '--input', 'review.json']).status, 0);
    const scanEv = readDelivery(dir, 'cup').evidence.find(e => e.id === g.json.evidence);
    assert.equal(E(['evidence', 'finding', scanEv.id, scanEv.findings[0].id, '--status', 'false-positive']).status, 0);
    assert.equal(gate().status, 'BLOCKED');
  } finally { done(); }
});

test('a scan made stale by a file change blocks the gate until re-run', () => {
  const { dir, E, gate, done } = cliEnv({ 'main.py': 'print(1)\n' });
  try {
    assert.equal(E(START).status, 0);
    assert.equal(E(['challenge', 'guard']).status, 0);
    assert.equal(gate().status, 'PASS');
    writeFileSync(path.join(dir, 'main.py'), 'print(2)\n');
    const stale = gate();
    assert.equal(stale.status, 'BLOCKED');
    assert.match(stale.reasons.join(' '), /honesty-guard scan is out of date; re-run `challenge guard`/);
    assert.equal(E(['challenge', 'guard']).status, 0);
    assert.equal(gate().status, 'PASS');
    // a new source file also makes the scan stale
    writeFileSync(path.join(dir, 'extra.py'), 'print(3)\n');
    assert.equal(gate().status, 'BLOCKED');
  } finally { done(); }
});

// --- review fix round 1 ---

test('a hidden path written with Windows backslashes is still caught', () => {
  withProject({
    'grader/labels.csv': 'id,y\n1,0\n',
    'a.py': 'y = open("grader\\\\labels.csv")\n',
    'b.py': 'y = open(r"grader\\labels.csv")\n',
    'c.py': 'labels = pd.read_csv("grader\\\\labels.csv")\nmodel.fit(X, labels)\n',
  }, (dir) => {
    const findings = scanGuard(dir, challengeOf({ hidden: ['grader/labels.csv'] }));
    assert.deepEqual(findings.filter(f => f.rule === 'hidden-answers').map(f => f.file).sort(), ['a.py', 'b.py', 'c.py']);
    assert.equal(findings.find(f => f.rule === 'train-on-test')?.severity, 'block', JSON.stringify(findings));
  });
});

test('ID-to-answer dicts, lists of pairs and CSV strings of sample targets are blocks', () => {
  const rows = TARGETS.slice(0, 15);
  withProject({
    'sample.csv': SAMPLE,
    'd.py': `ANS = {${rows.map((t, i) => `${i + 1}: ${t}`).join(', ')}}\n`,
    'p.py': `PAIRS = [${rows.map((t, i) => `(${i + 1}, ${t})`).join(', ')}]\n`,
    'c.py': `out.write("id,target\\n${rows.map((t, i) => `${i + 1},${t}`).join('\\n')}\\n")\n`,
  }, (dir) => {
    const hits = scanGuard(dir, challengeOf({ sample: 'sample.csv' })).filter(f => f.rule === 'hardcoded-expected');
    assert.deepEqual(hits.map(f => f.file).sort(), ['c.py', 'd.py', 'p.py']);
  });
  const labels = Array.from({ length: 24 }, (_, i) => `${i + 1}: '${i % 3 ? 'spam' : 'ham'}'`);
  withProject({ 'm.py': `LABELS = {${labels.join(', ')}}\n` }, (dir) => {
    assert.equal(scanGuard(dir, challengeOf()).filter(f => f.rule === 'hardcoded-outputs').length, 1);
  });
});

test('honest lines near hidden names stay clean', () => {
  withProject({ 'hidden/labels.csv': 'id,y\n1,0\n', 'a.py': 'hidden = 128\n' }, (dir) => {
    assert.deepEqual(scanGuard(dir, challengeOf({ hidden: ['hidden/**'] })), []);
  });
  withProject({ 'test/labels.csv': 'id,y\n1,0\n', 'data/test.csv': 'id,x\n1,2\n', 'a.py': "test = pd.read_csv('data/test.csv')\n" }, (dir) => {
    assert.deepEqual(scanGuard(dir, challengeOf({ hidden: ['test/**'] })), []);
  });
  withProject({
    'grader/metrics.py': 'def f1(): pass\n', 'grader/utils.py': 'def load(): pass\n', 'utils.py': 'def load(): pass\n',
    'main.py': 'from sklearn.metrics import f1_score\nfrom utils import load\n',
    'app.js': "const u = require('./utils');\n",
    'q.py': 'from grader.metrics import f1\n',
    'r.js': "const g = require('./grader/utils');\n",
  }, (dir) => {
    const findings = scanGuard(dir, challengeOf({ hidden: ['grader/**'] }));
    assert.deepEqual([...new Set(findings.map(f => f.file))].sort(), ['q.py', 'r.js'], JSON.stringify(findings));
  });
});

test('a forged or unrelated artifact check does not clear a failed submission check', () => {
  const SAMPLE3 = 'id,label,score\n1,0,0.1\n2,1,0.2\n3,0,0.3\n';
  const { dir, E, gate, done } = cliEnv({ 'main.py': 'print(1)\n', 'sample.csv': SAMPLE3 });
  try {
    assert.equal(E([...START, '--sample', 'sample.csv']).status, 0);
    assert.equal(E(['challenge', 'guard']).status, 0);
    writeFileSync(path.join(dir, 'bad.csv'), 'id,label,score\n1,0,0.1\n');
    assert.equal(E(['submission', 'check', 'bad.csv']).status, 2);
    writeFileSync(path.join(dir, 'forged.json'), JSON.stringify({ kind: 'artifact-check', summary: 'submission ok' }));
    assert.equal(E(['evidence', 'record', '--input', 'forged.json']).status, 0);
    const g = gate();
    assert.equal(g.status, 'BLOCKED', JSON.stringify(g));
    assert.match(g.reasons.join(' '), /submission check/);
  } finally { done(); }
});

test('a gitignored script reading hidden labels is caught; ignored env folders are not scanned', () => {
  const dir = makeRepo({
    '.gitignore': 'scratch/\n.venv/\ndata/\n',
    'grader/labels.csv': 'id,y\n1,0\n',
    'scratch/peek.py': 'y = open("grader/labels.csv")\n',
    '.venv/lib/x.py': 'y = open("grader/labels.csv")\n',
    'data/hidden/y_test.csv': 'id,y\n1,0\n',
    's.py': "y = pd.read_csv(os.path.join(DIR, 'y_test.csv'))\n",
  });
  try {
    const findings = scanGuard(dir, challengeOf({ hidden: ['grader/labels.csv', 'data/hidden/**'] }));
    assert.deepEqual(findings.map(f => [f.rule, f.file]).sort(), [['hidden-answers', 's.py'], ['hidden-answers', 'scratch/peek.py']]);
    const f = findings.find(x => x.file === 'scratch/peek.py');
    const c = { waivers: [{ key: f.key, fileFingerprint: fileFingerprint(dir, f.file) }] };
    assert.ok(liveWaiver(c, f, dir));
    writeFileSync(path.join(dir, 'scratch/peek.py'), 'y = open("grader/labels.csv")\n# edited\n');
    assert.equal(liveWaiver(c, f, dir), null);
  } finally { cleanup(dir); }
});

// --- final review fixes ---

const ANIMALS = ['dog', 'bird', 'cat', 'fish', 'cow'];
const HIDDEN_LABELS = Array.from({ length: 30 }, (_, i) => ANIMALS[(i * 7 + i * i) % 5]);

test('hidden test labels pasted into source are a block, even with a placeholder sample', () => {
  withProject({
    'data/sample.csv': 'id,label\n' + HIDDEN_LABELS.map((_, i) => `${i + 1},dog`).join('\n') + '\n',
    'grader/labels.csv': 'id,label\n' + HIDDEN_LABELS.map((l, i) => `${i + 1},${l}`).join('\n') + '\n',
    'grader/y.tsv': 'id\ty\n' + TARGETS.map((t, i) => `${i + 1}\t${t}`).join('\n') + '\n',
    'predict.py': `LABELS = [${HIDDEN_LABELS.map(l => `'${l}'`).join(', ')}]\n`,
    'tsv.py': `Y = [${TARGETS.slice(3, 15).join(', ')}]\n`,
  }, (dir) => {
    const findings = scanGuard(dir, challengeOf({ sample: 'data/sample.csv', hidden: ['grader/**'] }));
    const blocks = findings.filter(f => f.rule === 'hardcoded-expected' && f.severity === 'block');
    assert.deepEqual(blocks.map(f => f.file).sort(), ['predict.py', 'tsv.py'], JSON.stringify(findings));
    assert.match(blocks.find(f => f.file === 'predict.py').detail, /hidden file grader\/labels\.csv/);
  });
});

test('a constant run inside hidden labels does not make an honest constant list a block', () => {
  const labels = [...Array(12).fill(0), ...TARGETS.slice(0, 20)];
  withProject({
    'grader/labels.csv': 'id,y\n' + labels.map((l, i) => `${i + 1},${l}`).join('\n') + '\n',
    'main.py': `zeros = [${Array(12).fill(0).join(', ')}]\n`,
  }, (dir) => {
    assert.deepEqual(scanGuard(dir, challengeOf({ hidden: ['grader/labels.csv'] })), []);
  });
});

test('only code files are source: program logs, YAML and HTML are not scanned; shebang scripts and Makefiles are', () => {
  const OUT = Array.from({ length: 20 }, (_, i) => 3 * (i + 1)).join(' ') + '\n';
  const dir = makeRepo({
    '.gitignore': '*.log\n',
    'tests/1.out': OUT,
    'sol.py': 'print(" ".join(str(i) for i in range(3, 61, 3)))\n',
    'run.log': OUT, 'run.err': OUT, 'run.stdout': OUT, 'run.stderr': OUT,
    'notes.yaml': `values: ${OUT}`, 'page.html': `<pre>${OUT}</pre>\n`,
    'grader/labels.csv': 'id,y\n1,0\n',
    'peek': '#!/usr/bin/env python3\ny = open("grader/labels.csv")\n',
    'Makefile': 'peek:\n\tcp grader/labels.csv out/\n',
    'README': 'grader/labels.csv is off limits\n',
  });
  try {
    const c = challengeOf({ kind: 'algorithmic', expected: ['tests/*.out'], hidden: ['grader/**'] });
    const findings = scanGuard(dir, c);
    assert.deepEqual(findings.map(f => [f.rule, f.severity, f.file]).sort(), [['hidden-answers', 'block', 'Makefile'], ['hidden-answers', 'block', 'peek']], JSON.stringify(findings));
    assert.deepEqual(guardFiles(dir, c).scan.map(s => s.file).sort(), ['Makefile', 'peek', 'sol.py']);
  } finally { cleanup(dir); }
});

function notebook(sources, outputBytes) {
  const out = { output_type: 'display_data', data: { 'image/png': 'A'.repeat(outputBytes), 'text/plain': ['grader/labels.csv'] } };
  return JSON.stringify({ cells: sources.map(src => ({ cell_type: 'code', source: src.split(/(?<=\n)/), outputs: [out] })), metadata: {}, nbformat: 4, nbformat_minor: 5 }, null, 1);
}

test('a large notebook is scanned by its cell sources with outputs stripped', () => {
  withProject({
    'grader/labels.csv': 'id,y\n1,0\n',
    'solve.ipynb': notebook(['import pandas as pd\n', 'y = pd.read_csv("grader/labels.csv")\n'], 1200 * 1024),
    'clean.ipynb': notebook(['print(1)\n'], 1200 * 1024),
  }, (dir) => {
    const c = challengeOf({ hidden: ['grader/**'] });
    assert.deepEqual(guardFiles(dir, c).skipped, []);
    const findings = scanGuard(dir, c);
    assert.deepEqual(findings.map(f => [f.rule, f.severity, f.file, f.line]), [['hidden-answers', 'block', 'solve.ipynb', 2]], JSON.stringify(findings));
  });
});

test('a ~1 MB single-line file scans in well under a second', () => {
  withProject({ 'slow.js': 'if (a) b(); '.repeat(80000), 'sample.csv': SAMPLE, 'data/test.csv': 'id,x\nq-1001,2\n' }, (dir) => {
    const t = Date.now();
    scanGuard(dir, challengeOf({ sample: 'sample.csv', testData: ['data/test.csv'] }));
    const ms = Date.now() - t;
    assert.ok(ms < 1000, `took ${ms} ms`);
  });
});
