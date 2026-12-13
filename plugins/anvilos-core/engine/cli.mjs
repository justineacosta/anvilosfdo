#!/usr/bin/env node
// Anvilos delivery engine CLI. The engine is the single writer of .anvilos/deliveries/<id>/.
// Exit codes: 0 ok, 1 usage/IO/schema error, 2 rule refusal, 3 delivery paused by budget breach.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, realpathSync } from 'node:fs';
import { EngineError } from './lib/errors.mjs';
import { loadConfig } from './lib/store.mjs';

const ENGINE_DIR = path.dirname(fileURLToPath(import.meta.url));
const BOOLEAN_FLAGS = new Set(['json', 'force', 'brief', 'greenfield', 'client', 'all', 'write', 'help', 'version', 'unverified', 'record']);

/** Group name → lazily imported handler module (default export: run(args, ctx) → exit code). */
export const COMMANDS = {
  delivery: () => import('./commands/delivery.mjs'),
  project: () => import('./commands/project.mjs'),
  contract: () => import('./commands/contract.mjs'),
  registry: () => import('./commands/registry.mjs'),
  task: () => import('./commands/task.mjs'),
  budget: () => import('./commands/budget.mjs'),
  req: () => import('./commands/req.mjs'),
  cr: () => import('./commands/cr.mjs'),
  approve: () => import('./commands/approve.mjs'),
  reject: async () => ({ default: (await import('./commands/approve.mjs')).runReject }),
  approvals: async () => ({ default: (await import('./commands/approve.mjs')).runApprovals }),
  accept: async () => ({ default: (await import('./commands/approve.mjs')).runAccept }),
  evidence: () => import('./commands/evidence.mjs'),
  artifact: async () => ({ default: (await import('./commands/evidence.mjs')).runArtifact }),
  risk: () => import('./commands/risk.mjs'),
  quality: () => import('./commands/quality.mjs'),
  recover: () => import('./commands/recover.mjs'),
  checkpoint: async () => ({ default: (await import('./commands/recover.mjs')).runCheckpoint }),
  impact: () => import('./commands/impact.mjs'),
  status: async () => ({ default: (await import('./commands/delivery.mjs')).status }),
  report: () => import('./commands/report.mjs'),
  canvas: () => import('./commands/canvas.mjs'),
  guard: () => import('./commands/guard.mjs'),
  debt: () => import('./commands/debt.mjs'),
  design: () => import('./commands/design.mjs'),
  challenge: () => import('./commands/challenge.mjs'),
  score: () => import('./commands/score.mjs'),
  submission: () => import('./commands/submission.mjs'),
  export: () => import('./commands/export.mjs'),
  config: () => import('./commands/config.mjs'),
};

export function parseArgs(argv) {
  const out = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { out.flags['--'] = argv.slice(i + 1); break; }
    if (a.startsWith('--') && a.length > 2) {
      const eq = a.indexOf('=');
      if (eq > 2) { out.flags[a.slice(2, eq)] = a.slice(eq + 1); continue; }
      const key = a.slice(2);
      const next = argv[i + 1];
      if (!BOOLEAN_FLAGS.has(key) && next !== undefined && !(next.startsWith('--') && next.length > 2)) { out.flags[key] = next; i++; }
      else out.flags[key] = true;
    } else out._.push(a);
  }
  return out;
}

export function makeCtx(flags) {
  const projectDir = path.resolve(typeof flags.project === 'string' ? flags.project : process.cwd());
  let config = null;
  return {
    projectDir,
    engineDir: ENGINE_DIR,
    flags,
    json: flags.json === true,
    actor: typeof flags.actor === 'string' ? flags.actor : 'orchestrator',
    now: () => new Date().toISOString(),
    get config() { return config ??= loadConfig(projectDir); },
  };
}

function version() {
  try { return JSON.parse(readFileSync(path.join(ENGINE_DIR, '..', '.claude-plugin', 'plugin.json'), 'utf8')).version; }
  catch { return 'unknown'; }
}

export function helpText() {
  return [
    'Anvilos delivery engine',
    '',
    'Usage: node engine/cli.mjs <group> <action> [args] [--project <dir>] [--delivery <id>] [--json] [--actor <name>]',
    '',
    'Groups:',
    ...Object.keys(COMMANDS).map(g => `  ${g}`),
    '',
    'Exit codes: 0 ok, 1 usage/IO/schema error, 2 rule refusal, 3 paused by budget breach.',
    'Reference: skills/delivery-orchestrator/references/cli.md',
  ].join('\n');
}

export async function main(argv) {
  const { _, flags } = parseArgs(argv);
  if (flags.version === true) { process.stdout.write(`${version()}\n`); return 0; }
  if (!_.length || (flags.help === true && !_.length)) { process.stdout.write(helpText() + '\n'); return 0; }
  const [group, ...rest] = _;
  const loader = COMMANDS[group];
  if (!loader) throw new EngineError('USAGE', `unknown command '${group}'. Run with --help to list commands.`, 1);
  const mod = await loader();
  return mod.default(rest, makeCtx(flags));
}

// Compare real paths: started through a symlink or junction, argv[1] and import.meta.url name the same file differently.
function isMain() {
  if (!process.argv[1]) return false;
  const real = (p) => { try { return realpathSync(p); } catch { return path.resolve(p); } };
  return real(process.argv[1]) === real(fileURLToPath(import.meta.url));
}

if (isMain()) {
  main(process.argv.slice(2)).then(
    (code) => { process.exitCode = code ?? 0; },
    (err) => {
      if (err instanceof EngineError) { process.stderr.write(`Anvilos: ${err.message}\n`); process.exitCode = err.exitCode; }
      else { process.stderr.write(`Anvilos: unexpected error: ${err?.stack || err}\n`); process.exitCode = 1; }
    },
  );
}
