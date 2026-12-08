#!/usr/bin/env node
// Repository convenience wrapper around the engine's debt scan (single implementation in
// plugins/anvilos-core/engine/lib/debt.mjs). Exit 1 when any marker lacks an upgrade trigger.
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { scanDebt } from '../plugins/anvilos-core/engine/lib/debt.mjs';

const cwd = process.cwd();
const args = process.argv.slice(2);
const writeIndex = args.indexOf('--write');
const output = writeIndex >= 0 ? args[writeIndex + 1] : null;
const report = scanDebt(cwd);
console.log(JSON.stringify(report, null, 2));
if (report.missingUpgradeTrigger > 0) process.exitCode = 1;
if (output) {
  const target = path.resolve(cwd, output);
  const rel = path.relative(cwd, target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) { console.error('Output path must stay inside the current project.'); process.exit(2); }
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, JSON.stringify(report, null, 2) + '\n', { encoding: 'utf8', flag: 'wx' });
}
