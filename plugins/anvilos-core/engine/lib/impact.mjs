// Change Impact facts (spec §7): files, references, tests, owning tasks. The model does the analysis.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { git, isGitRepo } from './git.mjs';
import { listProjectFiles, matchesAny, normalizeGlob, isSecretFile } from './paths.mjs';
import { redact } from './redact.mjs';

export const MAX_REFS = 200;
const TEST_FILE = /(^|\/)(test|tests|__tests__|spec)\/|\.(test|spec)\.[a-z]+$/;
const isPathLike = (t) => /[\\/*?]/.test(t) || /\.[A-Za-z0-9]+$/.test(t);

/** impact(projectDir, state|null, targets) → { targets, files, references, tests, owningTasks, requirements, diffStat, truncated } */
export function impact(projectDir, state, targets) {
  const all = listProjectFiles(projectDir);
  const pathTargets = targets.filter(t => isPathLike(t) || existsSync(path.join(projectDir, t)));
  const symbols = targets.filter(t => !pathTargets.includes(t));
  const files = all.filter(f => matchesAny(f, pathTargets.map(normalizeGlob)));
  const tokens = [...new Set([...symbols, ...files.slice(0, 20).map(f => path.basename(f).replace(/\.[^.]+$/, ''))])].filter(t => t.length >= 2);

  let references = [];
  if (tokens.length) {
    if (isGitRepo(projectDir)) {
      const args = ['grep', '-n', '-I', '--untracked', '-F'];
      for (const t of tokens) args.push('-e', t);
      // Secret files are excluded from the search itself (never read), and filtered again defensively.
      args.push('--', '.', ':(exclude).anvilos', ':(exclude,glob)**/.env', ':(exclude,glob)**/.env.*');
      const r = git(args, projectDir, 30000);
      references = r.stdout.split('\n').filter(Boolean).map(line => {
        const m = /^(.*?):(\d+):(.*)$/.exec(line);
        return m ? { file: m[1].replace(/\\/g, '/'), line: Number(m[2]), text: m[3].trim().slice(0, 200) } : null;
      }).filter(r => r && !isSecretFile(r.file));
    } else {
      for (const f of all) {
        let text;
        try { text = readFileSync(path.join(projectDir, f), 'utf8'); } catch { continue; }
        if (text.includes('\0')) continue;
        text.split(/\r?\n/).forEach((l, i) => { if (tokens.some(t => l.includes(t))) references.push({ file: f, line: i + 1, text: l.trim().slice(0, 200) }); });
      }
    }
  }
  references = references.map(r => ({ ...r, text: redact(r.text) }));
  const truncated = references.length > MAX_REFS;
  references = references.slice(0, MAX_REFS);
  const touched = [...new Set([...files, ...references.map(r => r.file)])];
  const tests = [...new Set(touched.filter(f => TEST_FILE.test(f)))].sort();
  const owning = (state?.tasks || []).filter(t => t.status !== 'cancelled' && touched.some(f => matchesAny(f, t.ownedPaths)));
  const diffStat = isGitRepo(projectDir) ? git(['diff', '--stat'], projectDir).stdout.trim() : '';
  return {
    targets, files, references, tests,
    owningTasks: owning.map(t => t.id),
    requirements: [...new Set(owning.flatMap(t => t.requirements || []))].sort(),
    diffStat, truncated,
  };
}

export function renderImpact(r) {
  const lines = ['## Change impact facts (engine-generated)', '', `Targets: ${r.targets.map(t => `\`${t}\``).join(', ')}`, ''];
  lines.push('### Matched files', '', ...(r.files.length ? r.files.map(f => `- ${f}`) : ['- (none)']), '');
  lines.push(`### References${r.truncated ? ` (first ${MAX_REFS})` : ''}`, '', ...(r.references.length ? r.references.map(x => `- ${x.file}:${x.line} — \`${x.text.replace(/`/g, "'")}\``) : ['- (none)']), '');
  lines.push('### Tests touching these files', '', ...(r.tests.length ? r.tests.map(f => `- ${f}`) : ['- (none found — regression coverage may be missing)']), '');
  lines.push(`### Owning tasks: ${r.owningTasks.join(', ') || 'none'}`, `### Requirements: ${r.requirements.join(', ') || 'none'}`, '');
  if (r.diffStat) lines.push('### Uncommitted diff', '', '```', r.diffStat, '```');
  return lines.join('\n');
}
