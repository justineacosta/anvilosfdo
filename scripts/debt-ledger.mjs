#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
const cwd = process.cwd();
const args = process.argv.slice(2);
const writeIndex = args.indexOf('--write');
const output = writeIndex >= 0 ? args[writeIndex+1] : null;
const list = spawnSync('git',['ls-files','-co','--exclude-standard'],{cwd,encoding:'utf8',shell:false,windowsHide:true});
if (list.status !== 0) { console.error('Run this command inside a Git repository.'); process.exit(2); }
const files = list.stdout.split(/\r?\n/).filter(Boolean);
const findings = [];
const pattern = /(?:shortcut|anvilos-debt):\s*(.+)/i;
for (const rel of files) {
  if (/(^|\/)(node_modules|vendor|dist|build|\.git|\.next|coverage)(\/|$)/.test(rel)) continue;
  if (/\.(png|jpe?g|gif|webp|pdf|zip|lock)$/i.test(rel)) continue;
  let data; try { data = readFileSync(path.join(cwd,rel)); } catch { continue; }
  if (data.length > 2_000_000 || data.includes(0)) continue;
  const lines = data.toString('utf8').split(/\r?\n/);
  lines.forEach((line,i)=>{
    const m = line.match(pattern);
    if (!m) return;
    const body = m[1].trim();
    const parts = body.split(/\|\s*upgrade when:\s*/i);
    findings.push({file:rel,line:i+1,marker:line.trim(),description:parts[0].trim(),upgradeTrigger:parts[1]?.trim()||null,hasUpgradeTrigger:Boolean(parts[1]?.trim())});
  });
}
const report = { generatedAt:new Date().toISOString(), root:cwd, count:findings.length, findings, policy:'Markers identify deliberate limitations; they do not excuse security, privacy, or data-integrity omissions.' };
console.log(JSON.stringify(report,null,2));
if (findings.some(f=>!f.hasUpgradeTrigger)) process.exitCode = 1;
if (output) {
  const target = path.resolve(cwd,output);
  const rel = path.relative(cwd,target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) { console.error('Output path must stay inside the current project.'); process.exit(2); }
  mkdirSync(path.dirname(target),{recursive:true});
  writeFileSync(target,JSON.stringify(report,null,2)+'\n',{encoding:'utf8',flag:'wx'});
}
