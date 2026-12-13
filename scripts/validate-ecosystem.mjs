#!/usr/bin/env node
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGENT_CONTRACT_SECTIONS } from '../plugins/anvilos-core/engine/lib/registry.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
// Model and effort routing policy (docs/anvilos/AGENT-REGISTRY.md): every agent declares both.
const AGENT_MODELS=['haiku','sonnet','opus','fable','inherit'];
const AGENT_EFFORTS=['low','medium','high','xhigh','max'];
// Skill descriptions load into every session's skill listing: keep them to trigger text (0.6.0).
const DESC_WARN=300, DESC_MAX=500;
const errors=[]; const warnings=[]; let skills=0, agents=0, commands=0, workflows=0, plugins=0;
const readJson=(p)=>{try{return JSON.parse(readFileSync(p,'utf8'));}catch(e){errors.push(`${path.relative(root,p)}: invalid JSON (${e.message})`);return null;}};
const marketPath=path.join(root,'.claude-plugin','marketplace.json');
const market=readJson(marketPath);
if (!market || !Array.isArray(market.plugins)) errors.push('Marketplace manifest missing plugins array.');
for (const entry of market?.plugins||[]) {
  const dir=path.resolve(root,entry.source||'');
  if (!dir.startsWith(root+path.sep)) {errors.push(`Marketplace source escapes repository: ${entry.source}`);continue;}
  if (!existsSync(dir)) {errors.push(`Missing plugin path: ${entry.source}`);continue;}
  const manifest=readJson(path.join(dir,'.claude-plugin','plugin.json')); plugins++;
  if (!manifest?.name) errors.push(`${entry.source}: plugin name missing`);
  for (const folder of ['skills','agents','commands','workflows']) {
    const p=path.join(dir,folder); if (!existsSync(p)) continue;
    for (const file of walk(p)) {
      if (folder==='skills' && path.basename(file)==='SKILL.md') {skills++; checkFrontmatter(file,'name'); checkFrontmatter(file,'description'); checkDescriptionBudget(file); checkEngineRefs(file, entry.name);}
      if (folder==='agents' && file.endsWith('.md')) {agents++; checkFrontmatter(file,'name'); checkAgentContract(file, entry.name); checkAgentRouting(file);}
      if (folder==='commands' && file.endsWith('.md')) {commands++; checkFrontmatter(file,'description'); checkEngineRefs(file, entry.name);}
      if (folder==='workflows' && file.endsWith('.js')) {
        workflows++;
        const source=readFileSync(file,'utf8');
        if (!source.startsWith('export const meta =')) errors.push(`${path.relative(root,file)}: workflow meta must be the first statement`);
        const body=source.replace(/^export const meta = \{[\s\S]*?\};\s*/, '');
        try { new Function('agent','parallel','pipeline','phase','log','args', `return (async()=>{${body}\n})();`); }
        catch(e) { errors.push(`${path.relative(root,file)}: workflow body parse error (${e.message})`); }
      }
    }
  }
  const hp=path.join(dir,'hooks','hooks.json'); if (existsSync(hp)) readJson(hp);
}
function* walk(dir){ for(const entry of readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())yield*walk(p);else yield p;} }
function checkAgentContract(file, plugin){
  const text=readFileSync(file,'utf8');
  const missing=AGENT_CONTRACT_SECTIONS.filter(sct=>!new RegExp(`^## ${sct}[ \\t]*$`,'m').test(text));
  if(missing.length) errors.push(`${path.relative(root,file)}: agent is missing contract sections: ${missing.join(', ')}`);
}
function checkAgentRouting(file){
  const text=readFileSync(file,'utf8'); const end=text.indexOf('\n---',4); const fm=end>0?text.slice(4,end):'';
  const rel=path.relative(root,file);
  const model=(fm.match(/^model:\s*(\S+)\s*$/m)||[])[1]; const effort=(fm.match(/^effort:\s*(\S+)\s*$/m)||[])[1];
  if(!AGENT_MODELS.includes(model)) errors.push(`${rel}: model must be one of ${AGENT_MODELS.join('|')} (got ${model||'none'})`);
  if(!AGENT_EFFORTS.includes(effort)) errors.push(`${rel}: effort must be one of ${AGENT_EFFORTS.join('|')} (got ${effort||'none'})`);
}
function checkDescriptionBudget(file){
  const text=readFileSync(file,'utf8'); const end=text.indexOf('\n---',4); const fm=end>0?text.slice(4,end):'';
  const m=fm.match(/^description:[ \t]*(?:[>|]-?)?[ \t]*(.*(?:\n[ \t]+.*)*)/m); if(!m) return;
  const len=m[1].replace(/\s+/g,' ').trim().length; const rel=path.relative(root,file);
  if(len>DESC_MAX) errors.push(`${rel}: description is ${len} chars (max ${DESC_MAX}); move detail into the body`);
  else if(len>DESC_WARN) warnings.push(`${rel}: description is ${len} chars (aim for ${DESC_WARN} or fewer)`);
}
function checkEngineRefs(file, plugin){
  const text=readFileSync(file,'utf8');
  const rel=path.relative(root,file);
  if (/node scripts\//.test(text)) errors.push(`${rel}: references a repo-root script (not shipped with installed plugins); use the anvilos-core engine`);
  if (text.includes('engine/cli.mjs')) {
    if (plugin!=='anvilos-core') errors.push(`${rel}: references engine/cli.mjs outside anvilos-core; \${CLAUDE_PLUGIN_ROOT} would point at the wrong plugin — delegate to anvilos-core skills`);
    else if (!text.includes('node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs"')) errors.push(`${rel}: engine must be invoked as node "\${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs"`);
  }
}
function checkFrontmatter(file,required){ const text=readFileSync(file,'utf8'); if(!text.startsWith('---\n')) errors.push(`${path.relative(root,file)}: frontmatter missing`); else {const end=text.indexOf('\n---',4);if(end<0)errors.push(`${path.relative(root,file)}: frontmatter not closed`);else if(!new RegExp(`^${required}:\\s*.+$`,'m').test(text.slice(4,end)))errors.push(`${path.relative(root,file)}: ${required} missing in frontmatter`);} }
if (existsSync(path.join(root,'scripts','anvilos.mjs'))) workflows += 0; else errors.push('CLI script missing.');
console.log(`Anvilos structural validation: ${errors.length?'FAIL':'PASS'}`);
console.log(`Plugins: ${plugins}; skills: ${skills}; agents: ${agents}; commands: ${commands}; dynamic workflows: ${workflows}`);
for(const e of errors)console.error(`ERROR: ${e}`); for(const w of warnings)console.warn(`WARN: ${w}`);
if(errors.length)process.exit(1);
