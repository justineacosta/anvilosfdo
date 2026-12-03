// Helpers shared by CLI command handlers.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { EngineError } from '../lib/errors.mjs';
import * as store from '../lib/store.mjs';

export function resolveDeliveryId(ctx) {
  const id = typeof ctx.flags.delivery === 'string' ? ctx.flags.delivery : store.getActive(ctx.projectDir);
  if (!id) throw new EngineError('NO_DELIVERY', 'no active delivery; pass --delivery <id> or run `delivery init <id> --type … --size …` first', 1);
  if (!store.exists(ctx.projectDir, id)) throw new EngineError('NOT_FOUND', `delivery '${id}' not found under ${path.join(ctx.projectDir, '.anvilos', 'deliveries')}`, 1);
  return id;
}

export function requireFlag(ctx, name, hint = '') {
  const v = ctx.flags[name];
  if (typeof v !== 'string' || !v.trim()) throw new EngineError('USAGE', `--${name} is required${hint ? ` (${hint})` : ''}`, 1);
  return v;
}

export function optFlag(ctx, name, fallback = null) {
  const v = ctx.flags[name];
  return typeof v === 'string' ? v : fallback;
}

export function csvFlag(ctx, name) {
  const v = ctx.flags[name];
  return typeof v === 'string' ? v.split(',').map(s => s.trim()).filter(Boolean) : [];
}

export function requireArg(args, i, name) {
  if (!args[i]) throw new EngineError('USAGE', `missing <${name}>`, 1);
  return args[i];
}

/** Read structured JSON input from --<flag> <file> or --<flag> - (stdin). */
export function readJsonInput(ctx, flag = 'input') {
  const src = requireFlag(ctx, flag, 'a JSON file path, or - for stdin');
  let text;
  try { text = src === '-' ? readFileSync(0, 'utf8') : readFileSync(path.resolve(ctx.projectDir, src), 'utf8'); }
  catch (e) { throw new EngineError('USAGE', `cannot read --${flag} ${src}: ${e.message}`, 1); }
  try { return JSON.parse(text); }
  catch { throw new EngineError('USAGE', `--${flag} ${src} is not valid JSON`, 1); }
}

/**
 * Load the delivery under lock, apply fn(state) → { event, ref?, result? }, save, return result.
 * fn may throw EngineError to refuse; nothing is written in that case.
 */
export function mutate(ctx, fn, id = resolveDeliveryId(ctx)) {
  return store.withLock(ctx.projectDir, id, () => {
    const state = store.load(ctx.projectDir, id);
    const out = fn(state) || {};
    store.save(ctx.projectDir, state, { event: out.event || 'updated', ref: out.ref ?? null, by: ctx.actor, note: out.note }, ctx);
    return out.result !== undefined ? out.result : state;
  });
}

export function loadDelivery(ctx, id = resolveDeliveryId(ctx)) {
  return store.load(ctx.projectDir, id);
}

/** Print JSON when --json was given, otherwise the human text (or JSON fallback). */
export function print(ctx, data, human) {
  if (ctx.json || human === undefined) process.stdout.write(JSON.stringify(data, null, 2) + '\n');
  else process.stdout.write((typeof human === 'function' ? human(data) : human) + '\n');
}
