// Capability Discovery & Registry (spec §9) and capability-aware routing.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EngineError } from './errors.mjs';
import { loadData } from './data.mjs';

export const AGENT_CONTRACT_SECTIONS = ['Role', 'Responsibilities', 'Scope boundaries', 'Inputs', 'Outputs', 'Skills', 'Tools', 'Permissions', 'Dependencies', 'Quality expectations', 'Handoff', 'Completion criteria', 'Method', 'Required report'];
const ENGINE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_DIRS = 20000;

/** Minimal frontmatter parser: `key: value` and folded/literal blocks (`>-`, `|`). */
export function parseFrontmatter(text) {
  const t = String(text).replace(/\r\n/g, '\n');
  if (!t.startsWith('---\n')) return { data: {}, body: t };
  const end = t.indexOf('\n---', 4);
  if (end < 0) return { data: {}, body: t };
  const lines = t.slice(4, end).split('\n');
  const data = {};
  for (let i = 0; i < lines.length; i++) {
    const m = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(lines[i]);
    if (!m) continue;
    let [, key, value] = m;
    if (/^[>|][-+]?$/.test(value)) {
      const block = [];
      while (i + 1 < lines.length && (/^\s+/.test(lines[i + 1]) || lines[i + 1] === '')) block.push(lines[++i].trim());
      value = value.startsWith('>') ? block.filter(Boolean).join(' ') : block.join('\n');
    }
    data[key] = value.replace(/^["']|["']$/g, '').trim();
  }
  return { data, body: t.slice(end + 4).replace(/^\n/, '') };
}

const rel = (root, p) => path.relative(root, p).split(path.sep).join('/');
const read = (p) => { try { return readFileSync(p, 'utf8'); } catch { return null; } };
const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };
function* files(dir, pred, depth = 6) {
  if (depth < 0 || !isDir(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* files(p, pred, depth - 1);
    else if (pred(e.name, p)) yield p;
  }
}

function missingSections(body) {
  const heads = new Set([...String(body).matchAll(/^##\s+(.+?)\s*$/gm)].map(m => m[1].toLowerCase()));
  return AGENT_CONTRACT_SECTIONS.filter(s => !heads.has(s.toLowerCase()));
}

function entry(base, extra) {
  return { tools: [], model: null, effort: null, contractComplete: null, missingSections: [], description: '', ...base, ...extra, qualifiedName: `${base.plugin}:${extra.name ?? base.name}` };
}

/** Scan one plugin directory (has .claude-plugin/plugin.json or is a plugin root). */
function scanPlugin(pluginDir, source, root, pluginName) {
  const out = [];
  const base = { plugin: pluginName, source };
  for (const p of files(path.join(pluginDir, 'skills'), n => n === 'SKILL.md')) {
    const { data } = parseFrontmatter(read(p));
    out.push(entry(base, { kind: 'skill', name: data.name || path.basename(path.dirname(p)), description: data.description || '', location: rel(root, p) }));
  }
  for (const p of files(path.join(pluginDir, 'agents'), n => n.endsWith('.md'), 2)) {
    const { data, body } = parseFrontmatter(read(p));
    const miss = missingSections(body);
    out.push(entry(base, {
      kind: 'agent', name: data.name || path.basename(p, '.md'), description: data.description || '', location: rel(root, p),
      tools: (data.tools || '').split(',').map(s => s.trim()).filter(Boolean), model: data.model || null, effort: data.effort || null,
      contractComplete: miss.length === 0, missingSections: miss,
    }));
  }
  for (const p of files(path.join(pluginDir, 'commands'), n => n.endsWith('.md'), 2)) {
    const { data } = parseFrontmatter(read(p));
    out.push(entry(base, { kind: 'command', name: path.basename(p, '.md'), description: data.description || '', location: rel(root, p) }));
  }
  for (const p of files(path.join(pluginDir, 'workflows'), n => n.endsWith('.js'), 1)) {
    const src = read(p) || '';
    const name = /name:\s*["']([^"']+)["']/.exec(src)?.[1] || path.basename(p, '.js');
    const description = /description:\s*["']([^"']+)["']/.exec(src)?.[1] || '';
    out.push(entry(base, { kind: 'workflow', name, description, location: rel(root, p) }));
  }
  const hooks = path.join(pluginDir, 'hooks', 'hooks.json');
  if (existsSync(hooks)) {
    try {
      for (const event of Object.keys(JSON.parse(read(hooks)).hooks || {})) out.push(entry(base, { kind: 'hook', name: event, description: `${event} hook`, location: rel(root, hooks) }));
    } catch { /* invalid hooks.json is reported by the validator */ }
  }
  for (const p of files(path.join(pluginDir, 'scripts'), n => /\.(mjs|js|py|ps1)$/.test(n), 3)) {
    out.push(entry(base, { kind: 'script', name: rel(pluginDir, p), description: '', location: rel(root, p) }));
  }
  return out;
}

function pluginNameOf(dir) {
  try { return JSON.parse(readFileSync(path.join(dir, '.claude-plugin', 'plugin.json'), 'utf8')).name || path.basename(dir); }
  catch { return path.basename(dir); }
}

export function defaultMarketplaceRoot() {
  let d = ENGINE_DIR;
  for (let i = 0; i < 6; i++) {
    if (existsSync(path.join(d, '.claude-plugin', 'marketplace.json'))) return d;
    const up = path.dirname(d);
    if (up === d) break;
    d = up;
  }
  return null;
}

export function defaultPluginsHome() {
  return process.env.ANVILOS_PLUGINS_HOME || path.join(os.homedir(), '.claude', 'plugins');
}

/**
 * scanCapabilities({ marketplaceRoot, pluginsHome, projectDir })
 *   → { entries, overlaps: [{ name, kind, entries: qualifiedName[] }], installedStatus: 'known'|'unknown' }
 */
export function scanCapabilities({ marketplaceRoot = defaultMarketplaceRoot(), pluginsHome = defaultPluginsHome(), projectDir = null } = {}) {
  const entries = [];
  if (marketplaceRoot) {
    let market = null;
    try { market = JSON.parse(readFileSync(path.join(marketplaceRoot, '.claude-plugin', 'marketplace.json'), 'utf8')); } catch { /* none */ }
    for (const p of market?.plugins || []) {
      const dir = path.resolve(marketplaceRoot, p.source);
      if (dir.startsWith(marketplaceRoot) && isDir(dir)) entries.push(...scanPlugin(dir, 'bundled', marketplaceRoot, p.name));
    }
    for (const p of files(path.join(marketplaceRoot, 'templates'), n => n.endsWith('.md'), 0)) {
      entries.push(entry({ plugin: 'anvilos', source: 'bundled' }, { kind: 'template', name: path.basename(p, '.md'), location: rel(marketplaceRoot, p) }));
    }
    for (const p of files(path.join(marketplaceRoot, 'docs', 'anvilos', 'workflows'), n => n.endsWith('.md'), 0)) {
      const title = /^#\s+(.+)$/m.exec(read(p) || '')?.[1] || '';
      entries.push(entry({ plugin: 'anvilos', source: 'bundled' }, { kind: 'playbook', name: path.basename(p, '.md'), description: title, location: rel(marketplaceRoot, p) }));
    }
  } else {
    const pluginRoot = path.dirname(ENGINE_DIR);
    entries.push(...scanPlugin(pluginRoot, 'bundled', pluginRoot, pluginNameOf(pluginRoot)));
  }

  let installedStatus = 'unknown';
  if (pluginsHome && isDir(pluginsHome)) {
    installedStatus = 'known';
    let visited = 0;
    const stack = [[pluginsHome, 0]];
    while (stack.length && visited < MAX_DIRS) {
      const [dir, depth] = stack.pop();
      visited++;
      if (existsSync(path.join(dir, '.claude-plugin', 'plugin.json'))) {
        entries.push(...scanPlugin(dir, 'installed', pluginsHome, pluginNameOf(dir)));
        continue;
      }
      if (depth >= 6) continue;
      let kids = [];
      try { kids = readdirSync(dir, { withFileTypes: true }); } catch { continue; }
      for (const k of kids) if (k.isDirectory() && k.name !== 'node_modules' && k.name !== '.git') stack.push([path.join(dir, k.name), depth + 1]);
    }
    if (visited >= MAX_DIRS) installedStatus = 'unknown';
  }

  if (projectDir) {
    const c = path.join(projectDir, '.claude');
    entries.push(...scanPlugin(c, 'project', projectDir, 'project'));
  }

  const byName = new Map();
  for (const e of entries) {
    if (!['skill', 'agent', 'command'].includes(e.kind)) continue;
    const key = `${e.kind}\0${e.name}`;
    if (!byName.has(key)) byName.set(key, new Set());
    byName.get(key).add(e.qualifiedName);
  }
  const overlaps = [...byName.entries()].filter(([, s]) => s.size > 1).map(([k, s]) => { const [kind, name] = k.split('\0'); return { name, kind, entries: [...s].sort() }; }).sort((a, b) => a.name.localeCompare(b.name) || a.kind.localeCompare(b.kind));
  return { entries, overlaps, installedStatus };
}

/**
 * Resolve a qualified ('plugin:name') or bare name. Bare names follow config.capabilityPreference;
 * within a source tier, non-Anvilos plugins win (Anvilos bundles some methodology skills only as fallbacks).
 */
export function findCapability(registry, name, kind = null, config = null) {
  const pref = config?.capabilityPreference || ['installed', 'bundled', 'project'];
  const qualified = name.includes(':');
  const cands = registry.entries.filter(e => (!kind || e.kind === kind) && (qualified ? e.qualifiedName === name : e.name === name));
  if (!cands.length) return methodFallback(registry, name, kind);
  const rank = (e) => [pref.indexOf(e.source) < 0 ? 99 : pref.indexOf(e.source), e.plugin.startsWith('anvilos') ? 1 : 0, e.qualifiedName];
  cands.sort((a, b) => {
    const ra = rank(a), rb = rank(b);
    return ra[0] - rb[0] || ra[1] - rb[1] || ra[2].localeCompare(rb[2]);
  });
  return cands[0];
}

/** A core method with no installed skill resolves to the bundled fallback skill, tagged with the method it stands in for. */
function methodFallback(registry, name, kind) {
  if (kind && kind !== 'skill') return null;
  if (name.includes(':') && !name.startsWith('anvilos-core:')) return null;
  const method = name.replace(/^anvilos-core:/, '');
  const target = method === '$comment' ? null : loadData('routing').methodFallbacks?.[method];
  if (!target) return null;
  const e = registry.entries.find(x => x.kind === 'skill' && x.qualifiedName === target);
  return e ? { ...e, method } : null;
}

/** route(registry, intent, config, routingData?) → { intent, primary, specialists, agents, unavailable } */
export function route(registry, intent, config, routingData = loadData('routing')) {
  const spec = routingData.intents[intent];
  if (!spec) throw new EngineError('USAGE', `unknown intent '${intent}'. Known: ${Object.keys(routingData.intents).join(', ')}`, 1);
  const unavailable = [];
  const resolve = (names, kind) => names.map(n => { const e = findCapability(registry, n, kind, config); if (!e) unavailable.push(n); return e; }).filter(Boolean);
  return { intent, primary: resolve(spec.primary, 'skill'), specialists: resolve(spec.specialists, 'skill'), agents: resolve(spec.agents, 'agent'), unavailable };
}

const KIND_TITLES = { agent: 'Agents', skill: 'Skills', command: 'Commands', workflow: 'Native workflows', playbook: 'Playbooks', hook: 'Hooks', script: 'Scripts', template: 'Templates' };
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

/** Markdown inventory of bundled and project capabilities (installed ones are machine-specific and excluded). */
export function renderAudit(registry) {
  const list = registry.entries.filter(e => e.source !== 'installed').sort((a, b) => a.qualifiedName.localeCompare(b.qualifiedName) || a.location.localeCompare(b.location));
  const lines = ['<!-- anvilos:generated:start -->', '## Inventory summary', '', '| Kind | Count |', '|---|---|'];
  for (const k of Object.keys(KIND_TITLES)) lines.push(`| ${KIND_TITLES[k]} | ${list.filter(e => e.kind === k).length} |`);
  for (const k of Object.keys(KIND_TITLES)) {
    const xs = list.filter(e => e.kind === k);
    if (!xs.length) continue;
    lines.push('', `## ${KIND_TITLES[k]}`, '');
    if (k === 'agent') {
      lines.push('| Agent | Tools | Model | Effort | Contract | Location |', '|---|---|---|---|---|---|');
      for (const e of xs) lines.push(`| ${cell(e.qualifiedName)} | ${cell(e.tools.join(', '))} | ${cell(e.model)} | ${cell(e.effort)} | ${e.contractComplete ? 'complete' : `missing ${e.missingSections.length}/${AGENT_CONTRACT_SECTIONS.length}`} | ${cell(e.location)} |`);
    } else {
      lines.push('| Name | Description | Location |', '|---|---|---|');
      for (const e of xs) lines.push(`| ${cell(e.qualifiedName)} | ${cell((e.description || '').slice(0, 110))} | ${cell(e.location)} |`);
    }
  }
  const present = new Set(list.map(e => e.qualifiedName));
  const ov = registry.overlaps.map(o => ({ ...o, entries: o.entries.filter(q => present.has(q)) })).filter(o => o.entries.length > 1);
  lines.push('', '## Overlapping names', '', '| Kind | Name | Entries |', '|---|---|---|');
  for (const o of ov) lines.push(`| ${o.kind} | ${cell(o.name)} | ${cell(o.entries.join(', '))} |`);
  lines.push('<!-- anvilos:generated:end -->');
  return lines.join('\n') + '\n';
}
