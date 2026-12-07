// Read-only git helpers. Never used for writes.
import { spawnSync } from 'node:child_process';

export function git(args, cwd, timeout = 15000) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', shell: false, windowsHide: true, timeout, maxBuffer: 32 * 1024 * 1024 });
  return { status: r.status ?? 1, stdout: (r.stdout || '').replace(/\r\n/g, '\n'), stderr: r.stderr || '' };
}

export function isGitRepo(dir) {
  return git(['rev-parse', '--is-inside-work-tree'], dir).stdout.trim() === 'true';
}

export function gitHead(dir) {
  const r = git(['rev-parse', 'HEAD'], dir);
  return r.status === 0 ? r.stdout.trim() : null;
}

/** Porcelain status entries: [{ code, path }] with forward-slash paths. */
export function gitStatus(dir) {
  // -z: NUL-separated, paths unquoted and unescaped (exact non-ASCII names). Renames/copies carry the source path
  // as an extra entry right after the destination, which we skip.
  const r = git(['status', '--porcelain', '-z', '-uall'], dir);
  if (r.status !== 0) return [];
  const parts = r.stdout.split('\0');
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i];
    if (entry.length < 4) continue;
    const code = entry.slice(0, 2);
    out.push({ code, path: entry.slice(3).replace(/\\/g, '/') });
    if (code[0] === 'R' || code[0] === 'C') i++;
  }
  return out;
}
