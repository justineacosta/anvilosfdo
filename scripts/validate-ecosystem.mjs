#!/usr/bin/env node
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const errors=[]; const warnings=[]; let skills=0, agents=0, commands=0, workflows=0, plugins=0;
const CONTRACT_SECTIONS=['Role','Responsibilities','Scope boundaries','Inputs','Outputs','Skills','Tools','Permissions','Dependencies','Quality expectations','Handoff','Completion criteria','Method','Required report'];
// Agents whose full contract is still being written (deepen-skills project). This list may only shrink.
const AGENTS_PENDING=new Set(["anvilos-domain-packs:ai-agent-architect","anvilos-domain-packs:crm-cms-specialist","anvilos-domain-packs:data-engineer","anvilos-domain-packs:ecommerce-architect","anvilos-domain-packs:game-systems-engineer","anvilos-domain-packs:growth-engineer","anvilos-domain-packs:mobile-engineer","anvilos-domain-packs:saas-tenant-architect","anvilos-engineering:api-architect","anvilos-engineering:database-architect","anvilos-engineering:design-system-engineer","anvilos-engineering:integration-engineer","anvilos-engineering:ux-design-reviewer","anvilos-integrations:browser-automation-specialist","anvilos-integrations:github-integration-engineer","anvilos-integrations:mcp-architect","anvilos-integrations:provider-contract-reviewer","anvilos-integrations:supabase-integration-specialist","anvilos-integrations:vercel-integration-specialist","anvilos-operations:devops-engineer","anvilos-operations:documentation-specialist","anvilos-operations:incident-commander","anvilos-operations:migration-reviewer","anvilos-operations:sre-reviewer","anvilos-quality:accessibility-reviewer","anvilos-quality:performance-engineer","anvilos-quality:privacy-reviewer","anvilos-quality:supply-chain-auditor","anvilos-quality:threat-modeler","anvilos-seo:seo-analytics","anvilos-seo:seo-competitor","anvilos-seo:seo-content","anvilos-seo:seo-content-strategist","anvilos-seo:seo-ecommerce","anvilos-seo:seo-geo","anvilos-seo:seo-international","anvilos-seo:seo-lead","anvilos-seo:seo-local","anvilos-seo:seo-performance","anvilos-seo:seo-schema","anvilos-seo:seo-technical"]);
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
      if (folder==='skills' && path.basename(file)==='SKILL.md') {skills++; checkFrontmatter(file,'name'); checkFrontmatter(file,'description'); checkEngineRefs(file, entry.name);}
      if (folder==='agents' && file.endsWith('.md')) {agents++; checkFrontmatter(file,'name'); checkAgentContract(file, entry.name);}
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
  const name=path.basename(file,'.md');
  if(AGENTS_PENDING.has(`${plugin}:${name}`)) return;
  const text=readFileSync(file,'utf8');
  const missing=CONTRACT_SECTIONS.filter(sct=>!new RegExp(`^## ${sct}[ \\t]*$`,'m').test(text));
  if(missing.length) errors.push(`${path.relative(root,file)}: agent is missing contract sections: ${missing.join(', ')}`);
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
