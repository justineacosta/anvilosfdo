#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { MARKERS as markers } from '../plugins/anvilos-core/engine/lib/project.mjs';
const root = process.cwd();
const files = [];
for (const [name, candidates] of Object.entries(markers)) if (candidates.some(p=>existsSync(path.join(root,p)))) files.push(name);
let packageData = null;
try { packageData = JSON.parse(readFileSync(path.join(root,'package.json'),'utf8')); } catch {}
const srcDirs = ['src','app','pages','server','backend','frontend','api','tests','test'].filter(p=>existsSync(path.join(root,p)));
const git = existsSync(path.join(root,'.git'));
const result = { root, isGitRepository:git, detectedTechnologies:files, projectDirectories:srcDirs, package:{name:packageData?.name||null, scripts:Object.keys(packageData?.scripts||{})}, safety:'No .env or secret files were read.' };
if (process.argv.includes('--json')) console.log(JSON.stringify(result,null,2));
else { console.log(`Project: ${root}`); console.log(`Git repository: ${git?'yes':'no'}`); console.log(`Detected: ${files.join(', ')||'no common markers'}`); console.log(`Directories: ${srcDirs.join(', ')||'none'}`); if (packageData) console.log(`Package: ${packageData.name||'(unnamed)'}; scripts: ${Object.keys(packageData.scripts||{}).join(', ')||'none'}`); console.log('Secret files were not read.'); }
