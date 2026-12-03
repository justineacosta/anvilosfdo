#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const markers = {
  'Next.js': ['next.config.js','next.config.mjs','next.config.ts'],
  'Vite': ['vite.config.js','vite.config.ts','vite.config.mjs'],
  'React': ['src/App.tsx','src/App.jsx'],
  'Vue': ['vite.config.ts','vue.config.js'],
  'Angular': ['angular.json'],
  'SvelteKit': ['svelte.config.js','svelte.config.ts'],
  'Node.js': ['package.json'],
  'Python': ['pyproject.toml','requirements.txt'],
  'Rust': ['Cargo.toml'],
  'Go': ['go.mod'],
  'Laravel': ['artisan'],
  'Docker': ['Dockerfile','compose.yaml','docker-compose.yml'],
  'Supabase': ['supabase/config.toml'],
  'Prisma': ['prisma/schema.prisma'],
};
const files = [];
for (const [name, candidates] of Object.entries(markers)) if (candidates.some(p=>existsSync(path.join(root,p)))) files.push(name);
let packageData = null;
try { packageData = JSON.parse(readFileSync(path.join(root,'package.json'),'utf8')); } catch {}
const srcDirs = ['src','app','pages','server','backend','frontend','api','tests','test'].filter(p=>existsSync(path.join(root,p)));
const git = existsSync(path.join(root,'.git'));
const result = { root, isGitRepository:git, detectedTechnologies:files, projectDirectories:srcDirs, package:{name:packageData?.name||null, scripts:Object.keys(packageData?.scripts||{})}, safety:'No .env or secret files were read.' };
if (process.argv.includes('--json')) console.log(JSON.stringify(result,null,2));
else { console.log(`Project: ${root}`); console.log(`Git repository: ${git?'yes':'no'}`); console.log(`Detected: ${files.join(', ')||'no common markers'}`); console.log(`Directories: ${srcDirs.join(', ')||'none'}`); if (packageData) console.log(`Package: ${packageData.name||'(unnamed)'}; scripts: ${Object.keys(packageData.scripts||{}).join(', ')||'none'}`); console.log('Secret files were not read.'); }
