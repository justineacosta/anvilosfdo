// design: Claude Design canvas handoff. Works only on local snapshots (the skill downloads them); never on the network.
//   import <dir> [--screens A,B] [--unverified] · inventory · tokens --format css|json|tailwind [--out <path>]
//   checklist <screen> [--write] · diff <dir> [--unverified] · accept <NNN> --cr <CR-id>
//   decline <NNN> --statement "<user's words>" · link <screen> --tasks T-001,T-002 · status
import { existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { EngineError } from '../lib/errors.mjs';
import * as store from '../lib/store.mjs';
import { approvalStatus } from '../lib/approvals.mjs';
import {
  verifySnapshot, loadSnapshot, storeSnapshot, importDesign, recordDesignDiff, acceptDesign, declineDesign,
  linkScreenTasks, diffSnapshots, convertTokens, buildChecklist, renderChecklist, designBaseline, screenSnapshotId, pickScreens,
} from '../lib/design.mjs';
import { requireArg, requireFlag, optFlag, csvFlag, mutate, loadDelivery, print, resolveDeliveryId } from './_shared.mjs';

const ACTIONS = ['import', 'inventory', 'tokens', 'checklist', 'diff', 'accept', 'decline', 'link', 'status'];

function needDesign(state) {
  if (!state.design) throw new EngineError('NO_DESIGN', 'no Claude Design canvas imported in this delivery; run `design import <snapshot-dir>` first', 1);
  return state.design;
}

function currentSnapshot(ctx, id, state) {
  return loadSnapshot(path.join(store.paths(ctx.projectDir, id).dir, ...needDesign(state).current.snapshot.split('/')));
}

const unverified = (ctx) => ctx.flags.unverified === true;
const snapshotById = (ctx, id, snapId) => loadSnapshot(path.join(store.paths(ctx.projectDir, id).dir, 'design', 'snapshots', snapId));
const isUnverified = (state, snapId) => Boolean(state.design.snapshots.find(s => s.id === snapId)?.unverified);
const stemOf = (screen) => screen.replace(/\.dc\.html$/i, '').replace(/[^A-Za-z0-9_-]/g, '-');

function doImport(args, ctx) {
  const src = path.resolve(ctx.projectDir, requireArg(args, 1, 'snapshot-dir'));
  const id = resolveDeliveryId(ctx);
  const screens = csvFlag(ctx, 'screens');
  const out = mutate(ctx, (state) => {
    verifySnapshot(src, { unverified: unverified(ctx) });
    const probe = loadSnapshot(src);
    if (state.design) importDesign(state, { snapshotId: '000', snapshot: probe, manifest: probe.manifest }, ctx); // refuses before anything is stored
    pickScreens(probe, screens); // an unknown --screens name is refused before anything is stored
    const stored = storeSnapshot(ctx.projectDir, id, src, { unverified: unverified(ctx) });
    const snapshot = loadSnapshot(stored.dir);
    importDesign(state, { snapshotId: stored.id, snapshot, manifest: snapshot.manifest, screens, unverified: unverified(ctx) }, ctx);
    return { event: 'design.imported', ref: stored.id, result: { snapshot: stored.id, screens: state.design.screens.length, canvas: state.design.source.title, url: state.design.source.url, unverified: state.design.unverified, designGate: state.gates.includes('design') } };
  }, id);
  print(ctx, out, o => `Imported ${o.screens} screen(s) from "${o.canvas}" (snapshot ${o.snapshot})${o.unverified ? ' — UNVERIFIED: no sha256 check' : ''}. Design gate now required: show the screens and the component map, then \`approve design\` with the user's words.`);
  return 0;
}

function inventory(ctx) {
  const id = resolveDeliveryId(ctx);
  const state = loadDelivery(ctx, id);
  const snap = currentSnapshot(ctx, id, state);
  const followed = new Set(state.design.screens.filter(s => !s.retired).map(s => s.path));
  const cache = new Map([[state.design.current.snapshotId, snap]]);
  const pinnedInfo = (p) => {
    const sid = followed.has(p) ? screenSnapshotId(state, p) : state.design.current.snapshotId;
    if (!cache.has(sid)) cache.set(sid, snapshotById(ctx, id, sid));
    return cache.get(sid).screens.get(p)?.info;
  };
  const unverifiedUsed = [...new Set([state.design.current.snapshotId, ...[...followed].map(p => screenSnapshotId(state, p))])].some(sid => isUnverified(state, sid));
  const screens = [...snap.screens].map(([p, { info: currentInfo }]) => {
    const info = pinnedInfo(p) ?? currentInfo;
    const board = snap.canvas.boards.find(b => b.path === p) || {};
    const components = {};
    for (const c of info.components) {
      const k = c.name;
      components[k] ||= { count: 0, variants: [] };
      components[k].count++;
      const v = Object.entries(c.attrs).map(([a, b]) => `${a}=${b}`).join(' ');
      if (v && !components[k].variants.includes(v)) components[k].variants.push(v);
    }
    return { path: p, title: board.title ?? p, handedOff: followed.has(p), size: `${board.w}×${board.h}`, page: board.fill, interactive: board.interactive, components, links: info.links, tokens: info.tokens, rawColors: info.rawColors, tweaks: info.tweaks, loops: info.loops, conditionals: info.conditionals, errors: info.errors };
  });
  const navigation = screens.flatMap(s => s.links.map(to => ({ from: s.path, to })));
  const out = { canvas: snap.canvas.title, designSystem: snap.tokens ? snap.dsFolder : (snap.tokensError ? `${snap.dsFolder} (tokens unreadable: ${snap.tokensError})` : null), unverified: unverifiedUsed, screens, navigation };
  print(ctx, out, o => [
    `Canvas "${o.canvas}" · design system: ${o.designSystem ?? 'no design system (no tokens.json)'}${o.unverified ? ' · UNVERIFIED snapshot (no sha256 check)' : ''}`,
    ...o.screens.map(s => `- ${s.path}${s.handedOff ? '' : ' (not handed off)'} · ${s.title} · ${s.size}${s.page ? ' page' : ''}${s.interactive ? ' · interactive' : ''}\n    components: ${Object.entries(s.components).map(([n, c]) => `${n}×${c.count}`).join(', ') || 'none'} · tokens ${s.tokens.length} · raw colours ${s.rawColors}${s.tweaks.length ? ` · tweaks ${s.tweaks.join(', ')}` : ''}${s.errors.length ? `\n    PARSE ERRORS: ${s.errors.join('; ')}` : ''}`),
    `Navigation: ${o.navigation.map(n => `${n.from} → ${n.to}`).join(', ') || 'none'}`,
  ].join('\n'));
  return 0;
}

function tokens(ctx) {
  const id = resolveDeliveryId(ctx);
  const snap = currentSnapshot(ctx, id, loadDelivery(ctx, id));
  const format = requireFlag(ctx, 'format', 'css, json or tailwind');
  if (snap.tokensError) throw new EngineError('DS_UNREADABLE', `design system tokens unreadable: ${snap.tokensError}; fix the canvas design system and check again`, 1);
  const { output, notConverted } = convertTokens(snap.tokens, format);
  if (notConverted.length) process.stderr.write(`Anvilos: not converted (no ${format} mapping): ${notConverted.join(', ')}\n`);
  const out = optFlag(ctx, 'out');
  if (!out) { process.stdout.write(output); return 0; }
  const target = path.resolve(ctx.projectDir, out);
  const rel = path.relative(ctx.projectDir, target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new EngineError('BAD_PATH', '--out must stay inside the project directory', 1);
  if (existsSync(target)) throw new EngineError('EXISTS', `${rel} already exists; choose another path`, 1);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, output, { flag: 'wx' });
  print(ctx, { path: rel.split(path.sep).join('/'), format, notConverted }, o => `Wrote ${o.path} (${o.format}).`);
  return 0;
}

function checklist(args, ctx) {
  const id = resolveDeliveryId(ctx);
  const state = loadDelivery(ctx, id);
  needDesign(state);
  const wanted = requireArg(args, 1, 'screen');
  const hit = state.design.screens.find(s => s.path === wanted || s.path === `${wanted}.dc.html`);
  const sid = hit ? screenSnapshotId(state, hit.path) : state.design.current.snapshotId;
  const c = buildChecklist(snapshotById(ctx, id, sid), wanted);
  const screen = state.design.screens.find(s => s.path === c.screen);
  const url = state.artifacts.find(a => a.id === screen?.artifact)?.url ?? `${state.design.source.url}#artboard-${stemOf(c.screen)}`;
  const md = renderChecklist(c, { url, snapshot: sid, unverified: isUnverified(state, sid) });
  let written = null;
  if (ctx.flags.write === true) written = store.writeDeliveryFile(ctx.projectDir, id, `reports/design-checklist-${stemOf(c.screen)}.md`, md);
  print(ctx, { ...c, url, path: written }, () => (written ? `Wrote ${written}\n\n` : '') + md);
  return 0;
}

function diff(args, ctx) {
  const src = path.resolve(ctx.projectDir, requireArg(args, 1, 'snapshot-dir'));
  const id = resolveDeliveryId(ctx);
  const out = mutate(ctx, (state) => {
    const baseline = designBaseline(state, currentSnapshot(ctx, id, state));
    const stored = storeSnapshot(ctx.projectDir, id, src, { unverified: unverified(ctx) });
    const observed = loadSnapshot(stored.dir);
    const d = diffSnapshots(baseline, observed, state.design.declined);
    const { kept } = recordDesignDiff(state, { snapshotId: stored.id, snapshot: observed, diff: d, unverified: unverified(ctx) }, ctx);
    if (!kept) rmSync(stored.dir, { recursive: true, force: true }); // an unchanged check keeps no copy
    const pending = state.design.changes.filter(c => c.snapshot === stored.id && c.status === 'pending');
    const screens = pending.filter(c => c.screen).map(c => ({ screen: c.screen, kind: c.kind }));
    const ds = pending.find(c => c.kind === 'design-system');
    let draft = null;
    if (pending.length) {
      const parts = [...screens.map(s => `${s.screen} (${s.kind})`), ...(ds ? [`design system${ds.tokens.length ? ` (tokens: ${ds.tokens.join(', ')})` : ''}`] : [])];
      draft = store.writeDeliveryFile(ctx.projectDir, id, 'reports/design-cr-draft.json', JSON.stringify({ description: `Claude Design canvas changed after handoff: ${parts.join(', ')}`, justification: 'Claude Design canvas changed after handoff', impact: `${screens.length} screen(s)${ds ? ' and the design system' : ''}: ${parts.join(', ')}`, designSnapshot: stored.id }, null, 2) + '\n');
    }
    return { event: 'design.checked', ref: kept ? stored.id : null, note: `${pending.length} change(s)`, result: { snapshot: kept ? stored.id : null, changed: screens.length, designSystem: Boolean(ds), screens, tokens: d.tokens, canvas: d.canvas, draft, unverified: unverified(ctx) } };
  }, id);
  print(ctx, out, o => {
    const lines = [];
    if (o.changed || o.designSystem) {
      lines.push(`Canvas changed (snapshot ${o.snapshot}${o.unverified ? ', unverified' : ''}):`, ...o.screens.map(s => `  - ${s.screen}: ${s.kind}`));
      if (o.designSystem) lines.push('  - design system files changed');
    } else lines.push('No changes to the handed-off screens or the design system.');
    if (o.tokens.length) lines.push(`  tokens changed: ${o.tokens.map(t => t.name).join(', ')}`);
    if (o.canvas?.orderChanged) lines.push('  (for information) screen order changed on the canvas');
    for (const ti of o.canvas?.titles || []) lines.push(`  (for information) ${ti.path} renamed: "${ti.from}" → "${ti.to}"`);
    if (o.draft) lines.push(`The design approval is now stale${o.changed ? ' and tasks for the changed screens are blocked' : ''}. Change-request draft: ${o.draft} (\`cr add --input .anvilos/deliveries/<id>/${o.draft}\`), then \`design accept ${o.snapshot} --cr <CR-id>\` once approved, or \`design decline ${o.snapshot} --statement "…"\`.`);
    return lines.join('\n');
  });
  return 0;
}

function status(ctx) {
  const id = resolveDeliveryId(ctx);
  const state = loadDelivery(ctx, id);
  const d = needDesign(state);
  const approval = approvalStatus(state).find(a => a.gate === 'design');
  const out = {
    canvas: d.source.title, url: d.source.url, snapshot: d.current.snapshotId, unverified: isUnverified(state, d.current.snapshotId),
    screens: d.screens.filter(s => !s.retired).length, lastCheck: d.checks.at(-1)?.at ?? null,
    pending: d.changes.filter(c => c.status === 'pending').map(c => ({ screen: c.screen, kind: c.kind, snapshot: c.snapshot })),
    declined: d.declined.length, designApproval: approval?.status ?? 'not-required', designApprovalReason: approval?.reason ?? null,
    tokensUnreadable: currentSnapshot(ctx, id, state).tokensError ?? null,
  };
  print(ctx, out, o => `Canvas "${o.canvas}" (${o.url}) · snapshot ${o.snapshot}${o.unverified ? ' (unverified)' : ''} · ${o.screens} screens · last check ${o.lastCheck ?? 'never'} · ${o.pending.length} pending change(s)${o.pending.length ? `: ${o.pending.map(p => `${p.screen} (${p.kind})`).join(', ')}` : ''} · ${o.declined} declined · design approval: ${o.designApproval}${o.designApprovalReason ? ` (${o.designApprovalReason})` : ''}${o.tokensUnreadable ? ` · design system tokens unreadable (${o.tokensUnreadable})` : ''}`);
  return 0;
}

export default async function run(args, ctx) {
  const action = args[0];
  if (action === 'import') return doImport(args, ctx);
  if (action === 'inventory') return inventory(ctx);
  if (action === 'tokens') return tokens(ctx);
  if (action === 'checklist') return checklist(args, ctx);
  if (action === 'diff') return diff(args, ctx);
  if (action === 'status') return status(ctx);
  if (action === 'accept') {
    const snap = requireArg(args, 1, 'snapshot NNN');
    const cr = requireFlag(ctx, 'cr', 'the approved change request id');
    mutate(ctx, (state) => { needDesign(state); acceptDesign(state, snap, cr, ctx); return { event: 'design.accepted', ref: snap, note: cr }; });
    print(ctx, { snapshot: snap, cr }, `Snapshot ${snap} is now the current design (${cr}). Re-approve the design gate with the user's words, then re-review the changed screens.`);
    return 0;
  }
  if (action === 'decline') {
    const snap = requireArg(args, 1, 'snapshot NNN');
    const statement = requireFlag(ctx, 'statement', "the user's own words");
    mutate(ctx, (state) => { needDesign(state); declineDesign(state, snap, statement, ctx); return { event: 'design.declined', ref: snap }; });
    print(ctx, { snapshot: snap }, `Changes in snapshot ${snap} declined; the build keeps the current design and the same changes won't be raised again.`);
    return 0;
  }
  if (action === 'link') {
    const screen = requireArg(args, 1, 'screen');
    const tasks = csvFlag(ctx, 'tasks');
    if (!tasks.length) throw new EngineError('USAGE', '--tasks is required (comma-separated task ids)', 1);
    mutate(ctx, (state) => { needDesign(state); linkScreenTasks(state, screen, tasks); return { event: 'design.linked', ref: screen }; });
    print(ctx, { screen, tasks }, `${screen} is built by ${tasks.join(', ')}.`);
    return 0;
  }
  throw new EngineError('USAGE', `design: unknown action '${action ?? ''}'. Actions: ${ACTIONS.join(', ')}`, 1);
}
