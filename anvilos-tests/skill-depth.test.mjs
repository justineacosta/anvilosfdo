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
const rewritten = SKILLS.filter(s => REWRITE_SCOPE.has(s.id) && !PENDING.has(s.id));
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

test('no non-core skill references engine/cli.mjs', () => {
  for (const s of SKILLS.filter(x => x.plugin !== 'anvilos-core')) assert.ok(!s.text.includes('engine/cli.mjs'), s.id);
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
