import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const cli=path.join(root,'scripts','anvilos.mjs');
function run(args,cwd){return spawnSync(process.execPath,[cli,...args],{cwd,encoding:'utf8',shell:false});}
test('workflow state can be created, checkpointed, and resumed',()=>{
 const project=mkdtempSync(path.join(os.tmpdir(),'anvilos-cli-'));
 try {
  let r=run(['workflow','init','sample-flow','--title','Sample flow'],project);assert.equal(r.status,0,r.stderr);
  r=run(['workflow','checkpoint','sample-flow','--phase','requirements','--status','completed','--note','Acceptance criteria checked'],project);assert.equal(r.status,0,r.stderr);
  r=run(['workflow','checkpoint','sample-flow','--phase','design','--status','completed'],project);assert.notEqual(r.status,0,'approval gate should block completion');
  r=run(['workflow','checkpoint','sample-flow','--phase','design','--status','completed','--approval','approved','--note','User approved design'],project);assert.equal(r.status,0,r.stderr);
  r=run(['workflow','resume','sample-flow'],project);assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/sample-flow|Sample flow/);
  const state=JSON.parse(readFileSync(path.join(project,'.anvilos','state','workflows','sample-flow.json'),'utf8'));
  assert.equal(state.phases.find(p=>p.id==='design').approvedBy,'user-confirmed');
 } finally {rmSync(project,{recursive:true,force:true});}
});

test('project installation dry-run scopes marketplace registration and plugins to project',()=>{
 const r=run(['install','--scope','project','--plugins','all'],root);
 assert.equal(r.status,0,r.stderr);
 assert.match(r.stdout,/marketplace add .* --scope project/);
 assert.match(r.stdout,/anvilos-core@anvilos --scope project/);
 assert.match(r.stdout,/No changes made/);
});


test('legacy workflow state migration is non-destructive',()=>{
 const project=mkdtempSync(path.join(os.tmpdir(),'anvilos-migrate-'));
 try {
  mkdirSync(path.join(project,'.forgeos','state','workflows'),{recursive:true});
  writeFileSync(path.join(project,'.forgeos','state','workflows','old.json'),'old-state');
  mkdirSync(path.join(project,'.anvilos','state','workflows'),{recursive:true});
  writeFileSync(path.join(project,'.anvilos','state','workflows','existing.json'),'keep-me');
  const script=path.join(root,'scripts','migrate-legacy-state.mjs');
  const r=spawnSync(process.execPath,[script,project],{encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
  assert.equal(readFileSync(path.join(project,'.anvilos','state','workflows','old.json'),'utf8'),'old-state');
  assert.equal(readFileSync(path.join(project,'.anvilos','state','workflows','existing.json'),'utf8'),'keep-me');
  assert.equal(existsSync(path.join(project,'.forgeos','state','workflows','old.json')),true);
 } finally {rmSync(project,{recursive:true,force:true});}
});

