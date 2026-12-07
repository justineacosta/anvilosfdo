// project: discover, show
import { EngineError } from '../lib/errors.mjs';
import { discoverProject, readKnowledge } from '../lib/project.mjs';
import { print } from './_shared.mjs';

function human(k) {
  return [
    `Technologies: ${k.technologies.join(', ') || 'none detected'}`,
    `Package manager: ${k.packageManager ?? 'n/a'}; scripts: ${Object.entries(k.scripts).map(([n, v]) => `${n}=${v}`).join('; ') || 'none'}`,
    `CI: ${k.ci.join(', ') || 'none'}; test dirs: ${k.testDirs.join(', ') || 'none'}`,
    k.secretFilesPresent.length ? `Secret files present (not read): ${k.secretFilesPresent.join(', ')}` : 'No secret files detected at root.',
    `Git HEAD: ${k.gitHead ?? 'not a git repository'}${k.stale ? ' (knowledge is stale; run project discover)' : ''}`,
  ].join('\n');
}

export default async function run(args, ctx) {
  const action = args[0];
  if (action === 'discover') { print(ctx, discoverProject(ctx.projectDir, ctx.now), human); return 0; }
  if (action === 'show') {
    const k = readKnowledge(ctx.projectDir);
    if (!k) throw new EngineError('NOT_FOUND', 'no project knowledge yet; run `project discover`', 1);
    print(ctx, k, human);
    return 0;
  }
  throw new EngineError('USAGE', `project: unknown action '${action ?? ''}'. Actions: discover, show`, 1);
}
