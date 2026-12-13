// How the panel reaches anvilos-core's engine. Pure string handling (the mod has no Node): the caller checks
// candidates with $.fs.exists and runs the argv with $.process.run. Only the engine's `config` group is called.

const slash = (p) => String(p).replace(/\\/g, '/').replace(/\/+$/, '');
const parent = (p) => slash(p).replace(/\/[^/]*$/, '');

/** The argv for one engine call: an array, never a shell string, so paths with spaces stay one argument. */
export function engineArgv(coreRoot, args) {
  return ['node', `${slash(coreRoot)}/engine/cli.mjs`, ...args, '--json'];
}

/** Engine output → { ok, data } or { ok:false, code, reasons }. Refusals print JSON on stdout; other errors use stderr. */
export function parseEngineResult(stdout, stderr, exitCode) {
  let data = null;
  try { data = stdout && stdout.trim() ? JSON.parse(stdout) : null; } catch { data = null; }
  if (data && exitCode === 0) return { ok: true, data };
  if (data && data.ok === false) return { ok: false, code: data.code || 'ERROR', reasons: data.reasons || [] };
  const reasons = String(stderr || '').split(/\r?\n/).map(l => l.replace(/^Anvilos:\s*/, '').trim()).filter(Boolean);
  return { ok: false, code: 'ERROR', reasons: reasons.length ? reasons : [`engine exited with code ${exitCode}`] };
}

/**
 * Where anvilos-core may sit relative to this plugin, in order:
 * a sibling folder (this repo, a folder marketplace, --plugin-dir) and the plugin cache (<cache>/<plugin>/<version>).
 */
export function coreRootCandidates(pluginRoot, version) {
  const root = slash(pluginRoot);
  return [`${parent(root)}/anvilos-core`, `${parent(parent(root))}/anvilos-core/${version}`];
}

/**
 * One engine caller for the panel, built over the host's calls ($.fs, $.env, $.process, $.session):
 * deps = { pluginRoot, projectRoot(), exists(path), readText(path), getEnv(name), run(argv, { cwd, stdin, timeoutMs }) }.
 * It never rejects (every failure is a { ok:false } result), runs only the `config` group, finds core once and
 * forgets it when a run fails, so an updated install is found again.
 */
export function createEngine(deps) {
  let core = null;
  async function findCore() {
    if (core) return core;
    let version = '';
    try { version = JSON.parse(await deps.readText(`${slash(deps.pluginRoot)}/.claude-plugin/plugin.json`)).version || ''; } catch { version = ''; }
    for (const c of coreRootCandidates(deps.pluginRoot, version)) {
      try { if (await deps.exists(`${c}/engine/cli.mjs`)) return (core = c); } catch { /* refused: try the next */ }
    }
    try {
      const home = (await deps.getEnv('USERPROFILE')) || (await deps.getEnv('HOME'));
      const config = (await deps.getEnv('CLAUDE_CONFIG_DIR')) || (home ? `${slash(home)}/.claude` : null);
      if (config) {
        const c = coreRootFromInstalled(JSON.parse(await deps.readText(`${slash(config)}/plugins/installed_plugins.json`)), await deps.projectRoot());
        if (c && (await deps.exists(`${c}/engine/cli.mjs`))) return (core = c);
      }
    } catch { /* not found */ }
    return null;
  }
  return async function engine(args, stdin) {
    if (args[0] !== 'config') return { ok: false, code: 'BOUNDARY', reasons: ['the settings panel may only run the engine\'s config command'] };
    try {
      const root = await findCore();
      if (!root) return { ok: false, code: 'NO_CORE', reasons: ["can't find anvilos-core's engine; use /anvilos-core:settings instead"] };
      const r = await deps.run(engineArgv(root, args), { cwd: await deps.projectRoot(), stdin, timeoutMs: 60000 });
      return parseEngineResult(r.stdout, r.stderr, r.exitCode);
    } catch (err) {
      core = null;
      return { ok: false, code: 'ERROR', reasons: [`the engine could not run: ${err?.message ?? String(err)}`] };
    }
  };
}

/** anvilos-core's installPath from Claude Code's installed_plugins.json: this project's install first, then user scope. */
export function coreRootFromInstalled(installed, projectRoot) {
  const entries = installed?.plugins?.['anvilos-core@anvilos'];
  if (!Array.isArray(entries)) return null;
  const norm = (p) => slash(p).toLowerCase();
  const here = entries.find(e => (e.scope === 'project' || e.scope === 'local') && e.projectPath && norm(e.projectPath) === norm(projectRoot));
  const user = entries.find(e => e.scope === 'user');
  const hit = here || user;
  return hit?.installPath ? slash(hit.installPath) : null;
}
