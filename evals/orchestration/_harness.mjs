// Black-box harness for orchestration evals: drives the engine CLI against temporary git repositories.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { makeRepo, makeDir, cleanup, writeFile, writeJson, commitAll, runEngine, readDelivery } from '../../anvilos-tests/helpers/fixture.mjs';

export { makeRepo, makeDir, cleanup, writeFile, writeJson, commitAll, readDelivery };

/** check.js exits 0 when `file` contains `token` — a deterministic stand-in for a project's test command. */
export const CHECK = (file = 'src/app.js', token = 'FIXED') => `process.exit(require('fs').readFileSync(${JSON.stringify(file)},'utf8').includes(${JSON.stringify(token)})?0:1)`;

export function engine(dir) {
  const home = makeDir(); // empty plugins home: deterministic registry (bundled capabilities only)
  const env = { ANVILOS_PLUGINS_HOME: home };
  const enc = (input) => (input === undefined ? undefined : typeof input === 'string' ? input : JSON.stringify(input));
  const run = (args, input) => runEngine(input === undefined ? args : [...args, '--input', '-'], { cwd: dir, input: enc(input), env });
  const ok = (args, input) => { const r = run(args, input); assert.equal(r.status, 0, `\`${args.join(' ')}\` → ${r.status}: ${r.stderr}`); return r; };
  const code = (args, input) => run(args, input).status;
  const withJson = (args) => { const i = args.indexOf('--'); return i < 0 ? [...args, '--json'] : [...args.slice(0, i), '--json', ...args.slice(i)]; };
  const json = (args, input) => ok(withJson(args), input).json;
  const state = (id) => readDelivery(dir, id);
  const report = (rel, id) => readFileSync(path.join(dir, '.anvilos', 'deliveries', id, rel), 'utf8');
  /** Render a report and record it as the answer (standard/large deliveries). */
  const answerReport = (q) => { const p = json(['report', 'render', q]).path; ok(['contract', 'answer', q, '--status', 'answered', '--report', p]); };
  const done = () => cleanup(home);
  return { run, ok, code, json, state, report, answerReport, env, done };
}

export const req = (text, over = {}) => ({ text, kind: 'functional', priority: 'must', acceptance: [`${text} — verified by automated check`], ...over });
export const task = (over = {}) => ({ title: 'Implement', owner: 'anvilos-engineering:backend-engineer', kind: 'implementation', ownedPaths: ['src/**'], acceptance: ['works'], verification: [`node -e ${CHECK()}`], ...over });
export const result = (files, over = {}) => ({ agent: 'anvilos-engineering:backend-engineer', status: 'complete', summary: 'done', filesChanged: files, checksRun: [], ...over });
/** Evidence-run argv equivalent to a verification string `node -e <script>`. */
export const verifyArgv = (script = CHECK()) => ['--', 'node', '-e', script];
