// export managed-agents --agents <plugin:agent,…|all> --out <dir> [--force]
// Writes Claude Managed Agents resource files for `ant apply`. Files only; never calls the API.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EngineError } from '../lib/errors.mjs';
import { scanCapabilities } from '../lib/registry.mjs';
import { exportManagedAgents } from '../lib/export.mjs';
import { requireFlag, csvFlag, print } from './_shared.mjs';

const MARKETPLACE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

export default async function run(args, ctx) {
  if (args[0] !== 'managed-agents') throw new EngineError('USAGE', 'usage: export managed-agents --agents <plugin:agent,…|all> --out <dir> [--force]', 1);
  const list = csvFlag(ctx, 'agents');
  if (!list.length) throw new EngineError('USAGE', '--agents is required (comma-separated plugin:agent names, or all)', 1);
  const out = path.resolve(ctx.projectDir, requireFlag(ctx, 'out'));
  // Bundled plugins only: an installed copy (or a third-party skill) must never be what gets exported.
  const registry = scanCapabilities({ marketplaceRoot: MARKETPLACE_ROOT, pluginsHome: path.join(MARKETPLACE_ROOT, '.no-installed-plugins'), projectDir: null });
  const r = exportManagedAgents({ registry, root: MARKETPLACE_ROOT, names: list.includes('all') ? 'all' : list, out, force: ctx.flags.force === true });
  const agentFiles = r.files.filter(f => f.startsWith('agents')).map(f => f.split(path.sep).join('/'));
  print(ctx, r, o => [
    `Exported ${o.agents.length} agent(s) and ${o.skills.length} skill(s) to ${o.out}:`,
    ...o.files.map(f => `  ${f}`),
    '',
    'Nothing was applied. Review the files, then from that folder:',
    `  ant apply --dry-run -v ${agentFiles.join(' ')} environments/anvilos.yaml`,
    'Apply only after reviewing the plan (ant apply asks, or needs --yes without a terminal). Managed Agents is a beta, is not ZDR or HIPAA eligible, keeps session history until deleted, and bills session runtime on top of tokens.',
  ].join('\n'));
  return 0;
}
