// Export Anvilos agents (and the skills they name) as Claude Managed Agents resource files for `ant apply` (0.6.0).
// Files only: no network calls, nothing applied. The user reviews the files and runs `ant apply` themselves.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { EngineError } from './errors.mjs';
import { parseFrontmatter, findCapability } from './registry.mjs';
import { loadData } from './data.mjs';

export const TOOLSET = 'agent_toolset_20260401';
const BUILTIN = ['bash', 'read', 'write', 'edit', 'glob', 'grep', 'web_fetch', 'web_search'];
const CLAUDE_CODE_TO_TOOLSET = { Bash: ['bash'], Read: ['read'], Write: ['write'], Edit: ['edit'], Glob: ['glob'], Grep: ['grep'], WebFetch: ['web_fetch'], WebSearch: ['web_search'] };

/** Current model ID for an agent's `model` alias (pricing.json `aliases`); full IDs pass through. */
export function modelId(alias, data = loadData('pricing')) {
  if (!alias) return data.aliases.inherit;
  return data.aliases[alias] || alias;
}

/** Toolset configs: the agent's own Claude Code tools stay enabled; everything else (and the web tools) is off. */
export function toolsetFor(tools) {
  const allowed = new Set(tools.flatMap(t => CLAUDE_CODE_TO_TOOLSET[t] || []));
  return {
    type: TOOLSET,
    default_config: { enabled: true, permission_policy: { type: 'auto' } },
    configs: BUILTIN.filter(n => !allowed.has(n) || n.startsWith('web_')).map(name => ({ name, enabled: false })),
  };
}

const q = (s) => JSON.stringify(String(s));
function yaml(value, indent = 0) {
  const pad = ' '.repeat(indent);
  if (Array.isArray(value)) return value.map(v => (v && typeof v === 'object') ? `${pad}- ${yaml(v, indent + 2).trimStart()}` : `${pad}- ${scalar(v)}`).join('\n');
  return Object.entries(value).map(([k, v]) => {
    if (v && typeof v === 'object') return Array.isArray(v) && !v.length ? `${pad}${k}: []` : `${pad}${k}:\n${yaml(v, indent + 2)}`;
    return `${pad}${k}: ${scalar(v)}`;
  }).join('\n');
}
const scalar = (v) => typeof v === 'string' ? q(v) : String(v);

const PREAMBLE = [
  'You are running as a Claude Managed Agent, outside an Anvilos delivery. There is no Anvilos engine, orchestrator or `.anvilos/` state here:',
  'skip any step that records Anvilos state, approvals or evidence, and return your required report to the user instead.',
  'Never perform production, destructive, credential or external-write operations without the user\'s explicit approval in this session.',
].join(' ');

function copyDir(src, dst) {
  mkdirSync(dst, { recursive: true });
  for (const e of readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d); else copyFileSync(s, d);
  }
}

function skillRefs(body, registry) {
  const section = (body.split(/^## Skills[ \t]*$/m)[1] || '').split(/^## /m)[0];
  const out = [];
  for (const [, name] of section.matchAll(/`((?:anvilos-[a-z-]+:)?[a-z0-9-]+)`/g)) {
    const e = findCapability(registry, name, 'skill');
    // Only bundled Anvilos skills are exported; an installed third-party skill is never copied.
    if (e && e.source === 'bundled' && !out.some(x => x.qualifiedName === e.qualifiedName)) out.push(e);
  }
  return out;
}

/**
 * exportManagedAgents({ registry, root, names, out, force }) → { files, agents, skills, skipped }
 * names: qualified agent names (plugin:agent) or 'all'. Refuses to overwrite existing files without force.
 */
export function exportManagedAgents({ registry, root, names, out, force = false }) {
  const agents = registry.entries.filter(e => e.kind === 'agent' && e.source === 'bundled' && (names === 'all' || names.includes(e.qualifiedName) || names.includes(e.name)));
  const missing = names === 'all' ? [] : names.filter(n => !agents.some(a => a.qualifiedName === n || a.name === n));
  if (missing.length) throw new EngineError('NOT_FOUND', `unknown agent(s): ${missing.join(', ')} (use plugin:agent names from registry scan)`, 1);
  if (!agents.length) throw new EngineError('USAGE', 'no agents selected', 1);
  const plan = [];
  const skillsUsed = new Map();
  for (const a of agents) {
    const text = readFileSync(path.join(root, a.location), 'utf8');
    const { data, body } = parseFrontmatter(text);
    const skills = skillRefs(body, registry);
    for (const s of skills) skillsUsed.set(s.qualifiedName, s);
    const fm = {
      name: `${a.plugin}-${a.name}`,
      description: data.description || '',
      model: { id: modelId(data.model), effort: data.effort || 'high' },
      tools: [toolsetFor(a.tools)],
      ...(skills.length ? { skills: skills.map(s => `../skills/${s.name}`) } : {}),
      metadata: { source: `anvilos:${a.qualifiedName}`, anvilos_model_alias: data.model || 'inherit' },
    };
    plan.push({ rel: path.join('agents', `${a.name}.md`), content: `---\n${yaml(fm)}\n---\n\n${PREAMBLE}\n\n${body.trim()}\n` });
  }
  plan.push({ rel: path.join('environments', 'anvilos.yaml'), content: `${yaml({ name: 'anvilos-env', config: { type: 'cloud', networking: { type: 'limited', allow_package_managers: true } } })}\n` });
  const skillDirs = [...skillsUsed.values()].map(s => ({ src: path.dirname(path.join(root, s.location)), rel: path.join('skills', s.name) }));
  const conflicts = [...plan.map(p => p.rel), ...skillDirs.map(s => s.rel)].filter(rel => existsSync(path.join(out, rel)));
  if (conflicts.length && !force) throw new EngineError('RULE_EXISTS', `refusing to overwrite existing files in ${out}: ${conflicts.join(', ')} (review them, then pass --force)`, 2);
  for (const p of plan) { mkdirSync(path.dirname(path.join(out, p.rel)), { recursive: true }); writeFileSync(path.join(out, p.rel), p.content); }
  for (const s of skillDirs) if (existsSync(s.src) && statSync(s.src).isDirectory()) copyDir(s.src, path.join(out, s.rel));
  return { out, agents: agents.map(a => a.qualifiedName), skills: [...skillsUsed.keys()], files: [...plan.map(p => p.rel), ...skillDirs.map(s => s.rel + path.sep)] };
}
