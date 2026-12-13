// registry: scan, route, audit
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { EngineError } from '../lib/errors.mjs';
import { scanCapabilities, route, renderAudit } from '../lib/registry.mjs';
import { replaceGenerated } from '../lib/markers.mjs';
import { requireArg, optFlag, print } from './_shared.mjs';

function counts(entries) {
  const c = {};
  for (const e of entries) { c[e.source] ??= {}; c[e.source][e.kind] = (c[e.source][e.kind] || 0) + 1; }
  return c;
}

function scan(_args, ctx) {
  const reg = scanCapabilities({ projectDir: ctx.projectDir });
  const out = { installedStatus: reg.installedStatus, counts: counts(reg.entries), overlaps: reg.overlaps, entries: reg.entries };
  print(ctx, out, o => [
    ...Object.entries(o.counts).map(([src, k]) => `${src}: ${Object.entries(k).map(([kind, n]) => `${n} ${kind}s`).join(', ')}`),
    `installed plugins: ${o.installedStatus === 'known' ? 'scanned' : 'status unknown (plugins home unreadable)'}`,
    `overlapping names: ${o.overlaps.length}`,
  ].join('\n'));
  return 0;
}

function doRoute(args, ctx) {
  const intent = requireArg(args, 0, 'intent');
  const reg = scanCapabilities({ projectDir: ctx.projectDir });
  const r = route(reg, intent, ctx.config);
  const brief = (e) => ({ qualifiedName: e.qualifiedName, kind: e.kind, source: e.source, location: e.location, description: e.description, model: e.model, effort: e.effort, contractComplete: e.contractComplete, ...(e.method ? { method: e.method } : {}) });
  const label = (e) => e.method ? `${e.qualifiedName} (method: ${e.method})` : e.qualifiedName;
  const out = { intent, primary: r.primary.map(brief), specialists: r.specialists.map(brief), agents: r.agents.map(brief), unavailable: r.unavailable, installedStatus: reg.installedStatus };
  print(ctx, out, o => [
    `intent: ${o.intent}`,
    `primary: ${o.primary.map(e => `${label(e)} (${e.source})`).join(', ') || 'none available'}`,
    `specialists: ${o.specialists.map(label).join(', ') || 'none'}`,
    `agents: ${o.agents.map(e => `${e.qualifiedName}${e.model ? ` [${e.model}${e.effort ? `, ${e.effort}` : ''}]` : ''}`).join(', ') || 'none'}`,
    o.unavailable.length ? `unavailable: ${o.unavailable.join(', ')}` : '',
  ].filter(Boolean).join('\n'));
  return 0;
}

function audit(_args, ctx) {
  const reg = scanCapabilities({ pluginsHome: null, projectDir: ctx.projectDir });
  const md = renderAudit(reg);
  const out = optFlag(ctx, 'out');
  if (!out) { process.stdout.write(md); return 0; }
  const target = path.resolve(ctx.projectDir, out);
  const relp = path.relative(ctx.projectDir, target);
  if (relp.startsWith('..') || path.isAbsolute(relp)) throw new EngineError('BAD_PATH', '--out must stay inside the project directory', 1);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, replaceGenerated(existsSync(target) ? readFileSync(target, 'utf8') : null, md));
  print(ctx, { written: relp.split(path.sep).join('/') }, `Wrote ${relp}`);
  return 0;
}

export default async function run(args, ctx) {
  const action = args[0];
  if (action === 'scan') return scan(args.slice(1), ctx);
  if (action === 'route') return doRoute(args.slice(1), ctx);
  if (action === 'audit') return audit(args.slice(1), ctx);
  throw new EngineError('USAGE', `registry: unknown action '${action ?? ''}'. Actions: scan, route, audit`, 1);
}
