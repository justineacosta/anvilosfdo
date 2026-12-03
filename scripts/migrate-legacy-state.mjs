#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const projectRoot = path.resolve(process.argv[2] || process.cwd());
const sourceRoot = path.join(projectRoot, '.forgeos', 'state');
const targetRoot = path.join(projectRoot, '.anvilos', 'state');

if (!existsSync(sourceRoot)) {
  console.log('No previous ForgeOS workflow state was found. Nothing to migrate.');
  process.exit(0);
}

let copied = 0;
let skipped = 0;
function copyTree(source, target) {
  mkdirSync(target, { recursive: true });
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(target, entry.name);
    if (entry.isSymbolicLink()) {
      console.warn(`Skipped symbolic link: ${path.relative(projectRoot, from)}`);
      skipped++;
    } else if (entry.isDirectory()) {
      copyTree(from, to);
    } else if (entry.isFile()) {
      if (existsSync(to)) {
        console.warn(`Preserved existing destination: ${path.relative(projectRoot, to)}`);
        skipped++;
      } else {
        mkdirSync(path.dirname(to), { recursive: true });
        copyFileSync(from, to);
        copied++;
      }
    }
  }
}

copyTree(sourceRoot, targetRoot);
console.log(`State migration complete. Copied: ${copied}; skipped: ${skipped}.`);
console.log('The original .forgeos/state directory was preserved. Review the result before removing any legacy files.');
