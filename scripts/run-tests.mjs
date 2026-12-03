#!/usr/bin/env node
// Cross-platform test runner: collects *.test.mjs under the given directories
// and runs them with `node --test` (Node 20+ has no portable directory/glob form).
import { readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const dirs = process.argv.slice(2);
if (!dirs.length) { console.error('usage: run-tests.mjs <dir> [dir…]'); process.exit(1); }
const files = [];
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) { if (!['node_modules', 'fixtures'].includes(entry.name)) walk(p); }
    else if (entry.name.endsWith('.test.mjs')) files.push(p);
  }
}
for (const d of dirs) if (existsSync(d) && statSync(d).isDirectory()) walk(d);
if (!files.length) { console.error(`no *.test.mjs files under: ${dirs.join(', ')}`); process.exit(1); }
files.sort();
const r = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit', windowsHide: true });
process.exit(r.status ?? 1);
