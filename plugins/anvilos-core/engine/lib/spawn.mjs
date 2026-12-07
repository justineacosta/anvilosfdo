// Portable process spawning without a shell.
// On Windows, npm-installed CLIs (npm, npx, pnpm, yarn, claude…) are .cmd shims that Node refuses to spawn with
// shell:false (CVE-2024-27980) and cannot find by bare name. We resolve them through PATH/PATHEXT and run .cmd/.bat
// through an explicit `cmd.exe /d /s /c`, refusing arguments with characters cmd.exe would interpret.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { EngineError } from './errors.mjs';

const CMD_META = /["%^&|<>!]/;

/** Resolve a bare command name through PATH/PATHEXT on Windows; returns the input elsewhere or when not found. */
export function resolveWindows(cmd) {
  if (process.platform !== 'win32' || /[\\/]/.test(cmd) || path.extname(cmd)) return cmd;
  const exts = (process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean);
  for (const dir of (process.env.PATH || process.env.Path || '').split(path.delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      const p = path.join(dir, cmd + ext.toLowerCase());
      if (existsSync(p)) return p;
    }
  }
  return cmd;
}

/** spawnSync(bin, args, opts) that works for .cmd shims on Windows. Throws EngineError only for unsafe shim arguments. */
export function spawnPortable(bin, args = [], opts = {}) {
  let file = resolveWindows(bin);
  let argv = args;
  let options = { shell: false, windowsHide: true, ...opts };
  if (process.platform === 'win32' && /\.(cmd|bat)$/i.test(file)) {
    const all = [file, ...args];
    const bad = all.find(a => CMD_META.test(a));
    if (bad) throw new EngineError('USAGE', `argument ${JSON.stringify(bad)} contains characters cmd.exe would interpret; run the underlying node script directly instead`, 1);
    const line = all.map(a => (a === '' ? '""' : /\s/.test(a) ? `"${a}"` : a)).join(' ');
    argv = ['/d', '/s', '/c', `"${line}"`];
    file = process.env.ComSpec || 'cmd.exe';
    options = { ...options, windowsVerbatimArguments: true };
  }
  return spawnSync(file, argv, options);
}
