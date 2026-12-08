// debt [--out <project-relative path>] — scan shortcut/debt markers (works from an installed plugin)
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { EngineError } from '../lib/errors.mjs';
import { scanDebt } from '../lib/debt.mjs';
import { optFlag, print } from './_shared.mjs';

export default async function run(_args, ctx) {
  const report = scanDebt(ctx.projectDir, ctx.now);
  const out = optFlag(ctx, 'out');
  if (out) {
    const target = path.resolve(ctx.projectDir, out);
    const rel = path.relative(ctx.projectDir, target);
    if (rel.startsWith('..') || path.isAbsolute(rel)) throw new EngineError('BAD_PATH', '--out must stay inside the project directory', 1);
    if (existsSync(target)) throw new EngineError('EXISTS', `${rel} already exists; choose another path`, 1);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  }
  print(ctx, report, r => [
    `${r.count} debt marker(s); ${r.missingUpgradeTrigger} without an upgrade trigger.`,
    ...r.findings.map(f => `- ${f.file}:${f.line} ${f.description}${f.upgradeTrigger ? ` (upgrade when: ${f.upgradeTrigger})` : ' (NO upgrade trigger)'}`),
  ].join('\n'));
  return 0;
}
