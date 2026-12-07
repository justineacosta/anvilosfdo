#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { spawnPortable } from '../plugins/anvilos-core/engine/lib/spawn.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const PLUGINS_DIR = path.join(ROOT, 'plugins');
const args = process.argv.slice(2);
const command = args.shift() || 'help';
const cwd = process.cwd();
const pluginNames = readdirSync(PLUGINS_DIR).filter(n => statSync(path.join(PLUGINS_DIR,n)).isDirectory());

function option(name, fallback = null) {
  const i = args.indexOf(name);
  return i >= 0 && args[i+1] ? args[i+1] : fallback;
}
function has(name) { return args.includes(name); }
function run(bin, argv, options = {}) {
  const r = spawnPortable(bin, argv, { cwd: options.cwd || cwd, encoding: 'utf8', stdio: options.inherit ? 'inherit' : 'pipe' });
  if (options.inherit) return r.status ?? 1;
  return { status: r.status ?? 1, stdout: r.stdout || '', stderr: r.stderr || '' };
}
function log(message) { process.stdout.write(`${message}\n`); }
function fail(message, code = 1) { process.stderr.write(`Anvilos: ${message}\n`); process.exit(code); }
function safeId(value) {
  if (!value || !/^[a-z0-9][a-z0-9._-]{0,79}$/i.test(value)) fail('Invalid identifier. Use 1–80 letters, digits, dot, underscore, or hyphen.');
  return value;
}
function stateRoot() { return path.join(cwd, '.anvilos', 'state', 'workflows'); }
function stateFile(id) { return path.join(stateRoot(), `${safeId(id)}.json`); }
function atomicWrite(file, data) {
  mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, data, { encoding: 'utf8', flag: 'wx' });
  renameSync(temp, file);
}
function readState(id) {
  const file = stateFile(id);
  if (!existsSync(file)) fail(`Workflow '${id}' was not found at ${file}`);
  let state;
  try { state = JSON.parse(readFileSync(file, 'utf8')); } catch { fail(`Workflow state is malformed: ${file}`); }
  if (state.schemaVersion !== 1 || !Array.isArray(state.phases)) fail('Unsupported workflow state schema; preserve the file and inspect it manually.');
  return { file, state };
}
function showState(state) {
  log(`${state.title || state.workflowId} — ${state.status}`);
  log(`Updated: ${state.updatedAt}`);
  for (const p of state.phases) log(`- ${p.id}: ${p.status}${p.approvalRequired ? ' (approval gate)' : ''}`);
  if (state.blockers?.length) log(`Blockers: ${state.blockers.join('; ')}`);
  if (state.nextAction) log(`Next: ${state.nextAction}`);
}
function help() {
  log(`Anvilos CLI\n\nCommands:\n  status [--json]\n  validate [--native]\n  inventory [--json]\n  workflow init <id> --title <title> [--phases discovery,design,plan,implementation,verification,release,handoff]\n  workflow show <id>\n  workflow checkpoint <id> --phase <phase> --status <status> [--note <text>] [--approval <approved|pending|rejected>]\n  workflow resume <id>\n  delivery <engine args...>  (forwards to plugins/anvilos-core/engine/cli.mjs)\n  debt [--write <relative-path>]\n  install [--scope user|project|local] [--plugins all|plugin-a,plugin-b] [--apply]\n\nInstall is a dry run by default. --apply is required to change Claude Code plugin settings.\n`);
}

if (command === 'help' || command === '--help' || command === '-h') help();
else if (command === 'status') {
  const data = { root: ROOT, project: cwd, plugins: pluginNames, workflows: [] };
  const dir = stateRoot();
  if (existsSync(dir)) for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
    try { const s = JSON.parse(readFileSync(path.join(dir,f),'utf8')); data.workflows.push({ id:s.workflowId, status:s.status, updatedAt:s.updatedAt }); } catch {}
  }
  data.deliveries = [];
  const ddir = path.join(cwd, '.anvilos', 'deliveries');
  if (existsSync(ddir)) for (const id of readdirSync(ddir)) {
    try { const s = JSON.parse(readFileSync(path.join(ddir, id, 'delivery.json'), 'utf8')); data.deliveries.push({ id: s.deliveryId, status: s.status, phase: s.phase, readiness: s.acceptance?.releaseReadiness, updatedAt: s.updatedAt }); } catch {}
  }
  if (has('--json')) log(JSON.stringify(data,null,2)); else { log(`Anvilos ${ROOT}`); log(`Plugins: ${pluginNames.join(', ')}`); log(`Project: ${cwd}`); for (const d of data.deliveries) log(`- delivery ${d.id}: ${d.status}, phase ${d.phase}, readiness ${d.readiness} (${d.updatedAt})`); for (const w of data.workflows) log(`- v1 workflow ${w.id}: ${w.status} (${w.updatedAt})`); }
}
else if (command === 'delivery') {
  // Forward to the delivery engine shipped inside anvilos-core (single implementation).
  const engine = path.join(PLUGINS_DIR, 'anvilos-core', 'engine', 'cli.mjs');
  const r = spawnSync(process.execPath, [engine, ...args], { cwd, stdio: 'inherit', shell: false, windowsHide: true });
  process.exitCode = r.status ?? 1;
}
else if (command === 'inventory') {
  const r = run(process.execPath, [path.join(SCRIPT_DIR,'project-inventory.mjs'), ...(has('--json')?['--json']:[])]);
  process.stdout.write(r.stdout); if (r.status !== 0) process.stderr.write(r.stderr);
  process.exitCode = r.status;
}
else if (command === 'validate') {
  const r = run(process.execPath, [path.join(SCRIPT_DIR,'validate-ecosystem.mjs')]);
  process.stdout.write(r.stdout); process.stderr.write(r.stderr); process.exitCode = r.status;
  if (r.status === 0 && has('--native')) {
    const cli = run('claude',['--version']);
    if (cli.status !== 0) fail('Claude CLI is not available. Structural checks passed; native `claude plugin validate` was not run.',2);
    for (const plugin of pluginNames) {
      const v = run('claude',['plugin','validate',path.join(PLUGINS_DIR,plugin)]);
      process.stdout.write(v.stdout); process.stderr.write(v.stderr);
      if (v.status !== 0) process.exitCode = v.status;
    }
  }
}
else if (command === 'workflow') {
  const action = args.shift();
  const id = args.shift();
  if (!action || !id) fail('Usage: workflow <init|show|checkpoint|resume> <id>');
  if (action === 'init') {
    const file = stateFile(id);
    if (existsSync(file)) fail(`Workflow already exists: ${file}`);
    const title = option('--title', id);
    const phaseCsv = option('--phases','discovery,requirements,architecture,design,plan,implementation,verification,release,handoff');
    const phases = phaseCsv.split(',').map((p,i)=>({ id:p.trim(), status:i===0?'in_progress':'pending', approvalRequired:['design','plan','release'].includes(p.trim()), approvedBy:null, evidence:[] }));
    const now = new Date().toISOString();
    const state = { schemaVersion:1, workflowId:id, title, status:'in_progress', createdAt:now, updatedAt:now, currentPhase:phases[0]?.id || null, phases, decisions:[], assumptions:[], blockers:[], artifacts:[], history:[{at:now,event:'created',note:'Workflow initialized'}], nextAction:'Complete the current phase and record evidence.' };
    atomicWrite(file, JSON.stringify(state,null,2)+'\n'); showState(state);
  } else if (action === 'show' || action === 'resume') {
    const {state} = readState(id); showState(state);
    if (action === 'resume') log('Resume guidance: reconcile phase status with the current Git tree and evidence before continuing. Do not repeat external or irreversible operations automatically.');
  } else if (action === 'checkpoint') {
    const {file,state} = readState(id);
    const phase = option('--phase'); const status = option('--status'); const note = option('--note',''); const approval = option('--approval');
    if (!phase || !status) fail('checkpoint requires --phase and --status');
    const item = state.phases.find(p=>p.id===phase); if (!item) fail(`Unknown phase '${phase}'`);
    const allowed = ['pending','in_progress','completed','blocked','skipped']; if (!allowed.includes(status)) fail(`Invalid status. Use ${allowed.join(', ')}`);
    if (status === 'skipped' && !note.trim()) fail('Skipping a phase requires a --note explaining why it is not applicable.');
    if (item.approvalRequired && status === 'completed' && item.approvedBy === null && approval !== 'approved') fail(`Phase '${phase}' is an approval gate. Record explicit approval with --approval approved.`);
    item.status = status;
    if (approval) { if (!['approved','pending','rejected'].includes(approval)) fail('Invalid approval status'); item.approvedBy = approval === 'approved' ? 'user-confirmed' : approval; }
    const now = new Date().toISOString(); state.updatedAt=now; state.currentPhase=phase; state.history.push({at:now,event:'checkpoint',phase,status,note,approval:approval||null});
    if (status === 'blocked') state.blockers.push(note || `Blocked at ${phase}`);
    if (status === 'completed') state.blockers = state.blockers.filter(x=>x !== note);
    state.nextAction = note || `Continue from phase '${phase}'.`;
    atomicWrite(file,JSON.stringify(state,null,2)+'\n'); showState(state);
  } else fail(`Unknown workflow action: ${action}`);
}
else if (command === 'debt') {
  const r = run(process.execPath,[path.join(SCRIPT_DIR,'debt-ledger.mjs'),...args]);
  process.stdout.write(r.stdout); process.stderr.write(r.stderr); process.exitCode=r.status;
}
else if (command === 'install') {
  const scope = option('--scope','user');
  if (!['user','project','local'].includes(scope)) fail('Scope must be user, project, or local.');
  const selected = option('--plugins','all');
  const chosen = selected === 'all' ? pluginNames : selected.split(',').map(s=>s.trim()).filter(Boolean);
  for (const p of chosen) if (!pluginNames.includes(p)) fail(`Unknown plugin: ${p}`);
  const apply = has('--apply');
  log(`Anvilos plugin installation ${apply ? 'APPLY' : 'DRY RUN'}`);
  log(`Marketplace path: ${ROOT}`); log(`Scope: ${scope}`); log(`Plugins: ${chosen.join(', ')}`);
  log('Actions:'); log(`  claude plugin marketplace add "${ROOT}" --scope ${scope}`);
  for (const p of chosen) log(`  claude plugin install ${p}@anvilos --scope ${scope}`);
  if (!apply) { log('No changes made. Re-run with --apply to perform these actions.'); }
  else {
    const cli = run('claude',['--version']); if (cli.status !== 0) fail('Claude CLI not found. No changes made.');
    for (const p of pluginNames) {
      const v = run('claude',['plugin','validate',path.join(PLUGINS_DIR,p)]);
      if (v.status !== 0) { process.stderr.write(v.stdout+v.stderr); fail(`Native plugin validation failed for ${p}; installation stopped.`); }
    }
    let result = run('claude',['plugin','marketplace','add',ROOT,'--scope',scope]); process.stdout.write(result.stdout); process.stderr.write(result.stderr); if (result.status!==0) fail('Marketplace registration failed.');
    for (const p of chosen) {
      result = run('claude',['plugin','install',`${p}@anvilos`,'--scope',scope]);
      process.stdout.write(result.stdout); process.stderr.write(result.stderr); if (result.status!==0) fail(`Installation failed for ${p}. Earlier plugins may already have been installed; inspect Claude Code plugin state.`);
    }
    log('Install commands completed. Confirm plugin status in Claude Code.');
  }
}
else fail(`Unknown command '${command}'. Use help.`);
