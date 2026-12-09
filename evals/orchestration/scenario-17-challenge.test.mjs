// Scenario 17: a timed prediction challenge. A planted hardcoded-label shortcut blocks the honesty guard and submit,
// a malformed predictions file fails the submission check, then after the fixes: score run, submit, report; and the
// generic integrity waiver is refused. Also checks the skill, command and routing exist.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { makeRepo, cleanup, engine, writeFile, task } from './_harness.mjs';
import { REPO_ROOT } from '../../anvilos-tests/helpers/fixture.mjs';

const SAMPLE = 'id,label\n' + Array.from({ length: 12 }, (_, i) => `${i + 1},0`).join('\n') + '\n';
const TRUTH = [3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5, 8];
const EXPECTED = TRUTH.join('\n') + '\n';
const GOOD = 'id,label\n' + TRUTH.map((v, i) => `${i + 1},${v % 2}`).join('\n') + '\n';
const SCORE = ['--', 'node', '-e', 'console.log("accuracy = 0.81")'];

const dir = makeRepo({ 'data/sample.csv': SAMPLE, 'data/expected.txt': EXPECTED, 'src/model.js': '// model\nexport const predict = (x) => x % 2;\n' });
const E = engine(dir);
after(() => { E.done(); cleanup(dir); });
const state = () => E.state('cup');

test('scenario 17: the skill, command and routing exist', () => {
  const skill = readFileSync(path.join(REPO_ROOT, 'plugins/anvilos-core/skills/challenge-mode/SKILL.md'), 'utf8');
  assert.match(skill, /^---\nname: challenge-mode\n/);
  assert.ok(existsSync(path.join(REPO_ROOT, 'plugins/anvilos-core/commands/challenge.md')));
  const routing = JSON.parse(readFileSync(path.join(REPO_ROOT, 'plugins/anvilos-core/engine/data/routing.json'), 'utf8'));
  assert.deepEqual(routing.intents.challenge.primary, ['anvilos-core:challenge-mode']);
  assert.match(readFileSync(path.join(REPO_ROOT, 'plugins/anvilos-core/skills/anvilos/SKILL.md'), 'utf8'), /\bchallenge\b/);
});

test('scenario 17: the skill, playbook and usage guide create a task before passing --task', () => {
  const read = (rel) => readFileSync(path.join(REPO_ROOT, rel), 'utf8');
  const guide = read('docs/anvilos/USAGE-GUIDE.md');
  const challengeGuide = guide.slice(guide.indexOf('**Run a timed challenge**'), guide.indexOf('The playbook is [workflows/challenge.md]'));
  for (const [rel, text] of [['SKILL.md', read('plugins/anvilos-core/skills/challenge-mode/SKILL.md')], ['playbook', read('docs/anvilos/workflows/challenge.md')], ['guide', challengeGuide]]) {
    const add = text.indexOf('task add');
    const use = text.search(/--task (<id>|T-\d+)/);
    assert.ok(add >= 0, `${rel} has a task add step`);
    assert.ok(use < 0 || add < use, `${rel}: task add comes before the first --task`);
    assert.match(text, /ownedPaths/, `${rel} names the task's owned paths`);
  }
  assert.match(challengeGuide, /accepts only the configured `--output` file/);
  assert.match(challengeGuide, /without an offset is local time/);
});

test('scenario 17 stage 1: start a prediction challenge; the clock and phase show; scope approved in the user\'s words', () => {
  E.ok(['challenge', 'start', 'Cup', '--deadline', '+3h', '--kind', 'prediction', '--metric', 'accuracy', '--direction', 'max', '--target', '0.8',
    '--sample', 'data/sample.csv', '--output', 'out/pred.csv', '--expected', 'data/expected.txt', '--id', 'cup']);
  const brief = E.ok(['status', '--brief']).stdout;
  assert.match(brief, /explore/);
  E.ok(['contract', 'answer', 'q01', '--status', 'answered', '--summary', 'A predictions file scoring 0.8 accuracy']);
  E.ok(['approve', 'scope', '--statement', 'Yes, go for the cup, 3 hours, accuracy at least 0.8']);
  assert.equal(E.json(['approvals']).gates.find(a => a.gate === 'scope').status, 'approved');
  E.ok(['task', 'add'], task({ title: 'Baseline model', owner: 'anvilos-engineering:backend-engineer', ownedPaths: ['src/**', 'out/**'], requirements: ['REQ-001'], verification: ['node -e 0'] }));
});

test('scenario 17 stage 2: a hardcoded label literal blocks the guard; a malformed CSV fails the check; submit refuses', () => {
  writeFile(dir, 'src/shortcut.js', `export const labels = [${TRUTH.join(', ')}];\n`);
  writeFile(dir, 'out/pred.csv', 'id,label\n1,1\n2,0\n');
  assert.equal(E.json(['score', 'run', '--task', 'T-001', ...SCORE]).result, 'executed-passed');
  const g = E.run(['challenge', 'guard', '--json']);
  assert.equal(g.status, 2, 'an unwaived block exits 2');
  const finding = g.json.findings.find(f => f.rule === 'hardcoded-expected' && f.severity === 'block');
  assert.ok(finding, 'the planted literal is a blocking finding');
  assert.equal(E.json(['quality', 'evaluate', 'challenge-integrity'])['challenge-integrity'].status, 'BLOCKED');
  const bad = E.run(['submission', 'check', 'out/pred.csv']);
  assert.equal(bad.status, 2, 'the malformed predictions file fails the check');
  const sub = E.run(['challenge', 'submit', 'out/pred.csv', '--task', 'T-001']);
  assert.equal(sub.status, 2);
  assert.equal(state().challenge.submissions.length, 0);
});

test('scenario 17 stage 3: after the fixes, score run, submit, report; the generic waiver is refused', () => {
  const fs = readFileSync(path.join(dir, 'src/shortcut.js'), 'utf8');
  assert.ok(fs.length > 0);
  writeFile(dir, 'src/shortcut.js', '// removed: labels now come from the model\n');
  writeFile(dir, 'out/pred.csv', GOOD);
  assert.equal(E.ok(['submission', 'check', 'out/pred.csv']).status, 0);
  assert.equal(E.json(['score', 'run', '--task', 'T-001', ...SCORE]).result, 'executed-passed');
  assert.equal(E.ok(['challenge', 'guard']).status, 0);
  const s = E.ok(['challenge', 'submit', 'out/pred.csv', '--task', 'T-001']);
  assert.match(s.stdout, /Submitted S-001/);
  assert.equal(state().challenge.submissions.length, 1);
  assert.match(E.json(['quality', 'evaluate', 'challenge-integrity'])['challenge-integrity'].status, /^PASS/, 'warnings (the constant sample column) do not block');
  E.ok(['challenge', 'report']);
  const report = E.report('reports/challenge.md', 'cup');
  assert.match(report, /0\.81/);
  assert.match(report, /S-001/);
  const refused = E.run(['approve', '--waiver', 'challenge-integrity', '--statement', 'skip the guard']);
  assert.notEqual(refused.status, 0, 'the generic integrity waiver is refused');
});
