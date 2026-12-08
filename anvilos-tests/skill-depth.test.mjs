// Skill depth: rewritten skills follow the Anvilos skill standard; template text can't come back.
// Spec: docs/superpowers/specs/2026-12-09-deepen-skills-agents-design.md
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './helpers/fixture.mjs';

/** The 90 skills that were template text when this project started (the rewrite scope). */
export const REWRITE_SCOPE = new Set([
  'anvilos-domain-packs:ai-agent-engineering',
  'anvilos-domain-packs:ai-automation-engineering',
  'anvilos-domain-packs:crm-cms-engineering',
  'anvilos-domain-packs:data-engineering-analytics',
  'anvilos-domain-packs:ecommerce-engineering',
  'anvilos-domain-packs:game-development',
  'anvilos-domain-packs:growth-marketing-engineering',
  'anvilos-domain-packs:mobile-engineering',
  'anvilos-domain-packs:multi-tenant-saas-engineering',
  'anvilos-domain-packs:product-management',
  'anvilos-core:agent-authoring',
  'anvilos-core:brainstorming',
  'anvilos-core:executing-plans',
  'anvilos-core:finishing-a-development-branch',
  'anvilos-core:minimal-complete-change',
  'anvilos-core:parallel-agent-work',
  'anvilos-core:plugin-authoring',
  'anvilos-core:skill-authoring',
  'anvilos-core:subagent-driven-development',
  'anvilos-core:systematic-debugging',
  'anvilos-core:test-driven-development',
  'anvilos-core:using-anvilos',
  'anvilos-core:workflow-authoring',
  'anvilos-core:worktree-management',
  'anvilos-core:writing-plans',
  'anvilos-engineering:api-contract-design',
  'anvilos-engineering:application-audit',
  'anvilos-engineering:architecture-planning',
  'anvilos-engineering:backend-engineering',
  'anvilos-engineering:data-contract-engineering',
  'anvilos-engineering:database-engineering',
  'anvilos-engineering:design-system-engineering',
  'anvilos-engineering:documentation-handoff',
  'anvilos-engineering:form-and-workflow-engineering',
  'anvilos-engineering:frontend-engineering',
  'anvilos-engineering:fullstack-wiring',
  'anvilos-engineering:product-discovery',
  'anvilos-engineering:requirements-engineering',
  'anvilos-integrations:browser-automation',
  'anvilos-integrations:external-service-integration',
  'anvilos-integrations:github-integration',
  'anvilos-integrations:integration-engineering',
  'anvilos-integrations:integration-testing',
  'anvilos-integrations:mcp-integration',
  'anvilos-integrations:supabase-integration',
  'anvilos-integrations:tool-discovery',
  'anvilos-integrations:vercel-integration',
  'anvilos-integrations:webhook-engineering',
  'anvilos-operations:cloud-devops',
  'anvilos-operations:database-migrations',
  'anvilos-operations:deployment-release',
  'anvilos-operations:environment-configuration',
  'anvilos-operations:incident-response',
  'anvilos-operations:maintenance-operations',
  'anvilos-operations:observability-operations',
  'anvilos-operations:release-management',
  'anvilos-quality:accessibility-audit',
  'anvilos-quality:code-review',
  'anvilos-quality:dependency-supply-chain',
  'anvilos-quality:performance-engineering',
  'anvilos-quality:privacy-data-governance',
  'anvilos-quality:regression-analysis',
  'anvilos-quality:release-quality-gates',
  'anvilos-quality:reliability-review',
  'anvilos-quality:security-engineering',
  'anvilos-quality:test-automation-engineering',
  'anvilos-quality:testing-qa',
  'anvilos-quality:threat-modeling',
  'anvilos-seo:seo',
  'anvilos-seo:seo-agentic-readiness',
  'anvilos-seo:seo-analytics',
  'anvilos-seo:seo-audit',
  'anvilos-seo:seo-backlinks',
  'anvilos-seo:seo-competitor',
  'anvilos-seo:seo-content',
  'anvilos-seo:seo-content-brief',
  'anvilos-seo:seo-drift',
  'anvilos-seo:seo-ecommerce',
  'anvilos-seo:seo-geo',
  'anvilos-seo:seo-images',
  'anvilos-seo:seo-international',
  'anvilos-seo:seo-keyword-research',
  'anvilos-seo:seo-local',
  'anvilos-seo:seo-page',
  'anvilos-seo:seo-programmatic',
  'anvilos-seo:seo-schema',
  'anvilos-seo:seo-sitemap',
  'anvilos-seo:seo-sxo',
  'anvilos-seo:seo-technical',
  'anvilos-seo:seo-topic-clusters',
]);

/** Skills not rewritten yet. Each batch removes its skills; this list may only shrink. */
export const PENDING = new Set([
  'anvilos-seo:seo-agentic-readiness',
  'anvilos-seo:seo-analytics',
  'anvilos-seo:seo-audit',
  'anvilos-seo:seo-backlinks',
  'anvilos-seo:seo-competitor',
  'anvilos-seo:seo-content',
  'anvilos-seo:seo-content-brief',
  'anvilos-seo:seo-drift',
  'anvilos-seo:seo-ecommerce',
  'anvilos-seo:seo-geo',
  'anvilos-seo:seo-images',
  'anvilos-seo:seo-international',
  'anvilos-seo:seo-keyword-research',
  'anvilos-seo:seo-local',
  'anvilos-seo:seo-page',
  'anvilos-seo:seo-programmatic',
  'anvilos-seo:seo-schema',
  'anvilos-seo:seo-sitemap',
  'anvilos-seo:seo-sxo',
  'anvilos-seo:seo-technical',
  'anvilos-seo:seo-topic-clusters',
]);

/** Upper bound on PENDING: each batch task lowers it by the number of skills it rewrites. Raising it is a visible change that review must catch. */
export const PENDING_CAP = 21;

/** Methodology skills kept as concise fallbacks (an installed equivalent such as superpowers is preferred). */
export const FALLBACKS = new Set([
  'anvilos-core:brainstorming', 'anvilos-core:writing-plans', 'anvilos-core:executing-plans', 'anvilos-core:test-driven-development',
  'anvilos-core:systematic-debugging', 'anvilos-core:subagent-driven-development', 'anvilos-core:finishing-a-development-branch', 'anvilos-core:worktree-management',
]);

const TEMPLATE = ['Use this capability only when its outcome is relevant', 'Inputs to establish', 'Shared operating contract'];
const SECTIONS = ['Purpose', 'When to use', 'Method', 'Decision rules', 'Checklist', 'Anti-patterns', 'Verification and evidence', 'Example', 'Handoffs'];
const FALLBACK_SECTIONS = ['Purpose', 'Fallback', 'Method', 'Checklist', 'Verification and evidence', 'Handoffs'];

function allSkills() {
  const out = [];
  for (const plugin of readdirSync(path.join(REPO_ROOT, 'plugins'))) {
    const dir = path.join(REPO_ROOT, 'plugins', plugin, 'skills');
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      const file = path.join(dir, name, 'SKILL.md');
      if (existsSync(file)) out.push({ id: `${plugin}:${name}`, plugin, name, dir: path.join(dir, name), text: readFileSync(file, 'utf8') });
    }
  }
  return out;
}
function capabilities() {
  const names = new Set();
  for (const plugin of readdirSync(path.join(REPO_ROOT, 'plugins'))) {
    for (const kind of ['skills', 'agents']) {
      const dir = path.join(REPO_ROOT, 'plugins', plugin, kind);
      if (!existsSync(dir)) continue;
      for (const n of readdirSync(dir)) names.add(`${plugin}:${n.replace(/\.md$/, '')}`);
    }
  }
  return names;
}
const SKILLS = allSkills();
// Every skill is held to the standard except these hand-written ones, which keep their own structure. New skills are covered by default.
export const EXEMPT = new Set([
  'anvilos-core:anvilos', 'anvilos-core:anvilos-status', 'anvilos-core:change-impact-analysis', 'anvilos-core:delivery-orchestrator',
  'anvilos-core:delivery-retrospective', 'anvilos-core:workflow-resume', 'anvilos-engineering:claude-design-handoff', 'anvilos-engineering:plan-canvas',
]);
const rewritten = SKILLS.filter(s => !EXEMPT.has(s.id) && !PENDING.has(s.id));

test('EXEMPT is frozen at the 8 hand-written skills and holds no rewrite-scope skill', () => {
  assert.equal(EXEMPT.size, 8);
  for (const id of EXEMPT) assert.ok(!REWRITE_SCOPE.has(id), id);
});
const inOrder = (text, sections) => {
  let last = -1;
  for (const s of sections) {
    const i = text.search(new RegExp(`^## ${s}[ \t]*$`, 'm'));
    if (i <= last) return s;
    last = i;
  }
  return null;
};

test('PENDING and FALLBACKS stay inside the rewrite scope', () => {
  for (const id of PENDING) assert.ok(REWRITE_SCOPE.has(id), id);
  for (const id of FALLBACKS) assert.ok(REWRITE_SCOPE.has(id), id);
});

test('no template phrases outside PENDING', () => {
  for (const s of SKILLS.filter(x => !PENDING.has(x.id))) for (const t of TEMPLATE) assert.ok(!s.text.includes(t), `${s.id} still contains "${t}"`);
});

test('PENDING only shrinks: a pending skill still has template text', () => {
  for (const s of SKILLS.filter(x => PENDING.has(x.id))) assert.ok(TEMPLATE.some(t => s.text.includes(t)), `${s.id} was rewritten; remove it from PENDING`);
});

test('rewritten non-fallback skills have the 9 standard sections in order', () => {
  for (const s of rewritten.filter(x => !FALLBACKS.has(x.id))) {
    const bad = inOrder(s.text, SECTIONS);
    assert.equal(bad, null, `${s.id}: section "## ${bad}" missing or out of order`);
  }
});

test('rewritten fallback skills have the fallback sections in order', () => {
  for (const s of rewritten.filter(x => FALLBACKS.has(x.id))) {
    const bad = inOrder(s.text, FALLBACK_SECTIONS);
    assert.equal(bad, null, `${s.id}: section "## ${bad}" missing or out of order`);
  }
});

test('PENDING never exceeds PENDING_CAP', () => {
  assert.ok(PENDING.size <= PENDING_CAP, `PENDING has ${PENDING.size} skills; the cap is ${PENDING_CAP}`);
});

const ENGINE_GROUPS = 'task|evidence|approve|req|cr|risk|artifact|quality|contract|report|impact|design|project|registry|status|debt|budget|delivery|recover|checkpoint|guard|canvas|approvals|reject|accept';
test('no non-core skill calls the engine directly (cli path, ENGINE placeholder or anvilos wrapper)', () => {
  const wrapper = new RegExp('`anvilos (' + ENGINE_GROUPS + ') ');
  for (const s of SKILLS.filter(x => x.plugin !== 'anvilos-core')) {
    assert.ok(!s.text.includes('engine/cli.mjs'), `${s.id}: engine/cli.mjs`);
    assert.ok(!/\bENGINE /.test(s.text), `${s.id}: ENGINE placeholder`);
    assert.ok(!wrapper.test(s.text), `${s.id}: anvilos wrapper form`);
  }
});

/** Inline code spans and the lines of fenced code blocks: the places a model copies commands from. */
function codeSpans(text) {
  const out = [];
  const fenced = text.replace(/```[^\n]*\n([\s\S]*?)```/g, (_, body) => { out.push(...body.split('\n')); return ''; });
  for (const [span] of fenced.matchAll(/`[^`\n]+`/g)) out.push(span);
  return out;
}
function componentFiles() {
  const out = SKILLS.map(s => ({ id: s.id, text: s.text }));
  for (const plugin of readdirSync(path.join(REPO_ROOT, 'plugins'))) {
    for (const kind of ['agents', 'commands']) {
      const dir = path.join(REPO_ROOT, 'plugins', plugin, kind);
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir)) if (f.endsWith('.md')) out.push({ id: `${plugin}/${kind}/${f}`, text: readFileSync(path.join(dir, f), 'utf8') });
    }
  }
  return out;
}
test('engine commands are written in full in every skill, agent and command (inline and fenced code)', () => {
  for (const c of componentFiles()) {
    for (const span of codeSpans(c.text)) {
      if (/\bapprove --op /.test(span)) assert.match(span, /--statement/, `${c.id}: ${span}`);
      if (/\bcr approve\b/.test(span)) assert.match(span, /cr approve <?CR/, `${c.id}: ${span}`);
      if (/\bcontract answer /.test(span)) assert.match(span, /--status/, `${c.id}: ${span}`);
    }
  }
});

test('references links resolve', () => {
  for (const s of rewritten) {
    for (const [, link] of s.text.matchAll(/\]\((references\/[^)#\s]+)/g)) assert.ok(existsSync(path.join(s.dir, link)), `${s.id}: ${link}`);
  }
});

test('handoffs name real capabilities', () => {
  const caps = capabilities();
  for (const s of rewritten) {
    for (const [, ref] of s.text.matchAll(/`(anvilos-[a-z-]+:[a-z0-9-]+)`/g)) assert.ok(caps.has(ref), `${s.id} names ${ref}, which doesn't exist`);
  }
});

test('authoring skills match what the validator requires', async () => {
  const { AGENT_CONTRACT_SECTIONS } = await import('../plugins/anvilos-core/engine/lib/registry.mjs');
  const text = (name) => SKILLS.find(s => s.id === `anvilos-core:${name}`).text;
  const agent = text('agent-authoring');
  for (const s of AGENT_CONTRACT_SECTIONS) assert.ok(agent.includes(`\`## ${s}\``), `agent-authoring must name \`## ${s}\``);
  const skill = text('skill-authoring');
  for (const s of SECTIONS) assert.ok(skill.includes(`\`## ${s}\``), `skill-authoring must name \`## ${s}\``);
  for (const f of ['`name`', '`description`']) assert.ok(skill.includes(f), `skill-authoring must name frontmatter ${f}`);
  const plugin = text('plugin-authoring');
  for (const f of ['.claude-plugin/plugin.json', '.claude-plugin/marketplace.json', 'claude plugin validate']) assert.ok(plugin.includes(f), `plugin-authoring must name ${f}`);
  assert.ok(text('workflow-authoring').includes('export const meta'), 'workflow-authoring must name export const meta');
});
