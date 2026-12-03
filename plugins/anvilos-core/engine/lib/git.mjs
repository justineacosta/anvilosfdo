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
  const r = git(['status', '--porcelain', '-uall'], dir);
  if (r.status !== 0) return [];
  return r.stdout.split('\n').filter(Boolean).map(line => {
    let p = line.slice(3);
    if (p.includes(' -> ')) p = p.split(' -> ')[1];
    p = p.replace(/^"|"$/g, '');
    return { code: line.slice(0, 2), path: p.replace(/\\/g, '/') };
  });
}
