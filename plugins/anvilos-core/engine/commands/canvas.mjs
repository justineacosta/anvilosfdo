// canvas: render  — writes .anvilos/deliveries/<id>/canvas.html (read-only board; git-ignored per delivery)
import path from 'node:path';
import { EngineError } from '../lib/errors.mjs';
import * as store from '../lib/store.mjs';
import { renderCanvas } from '../lib/canvas.mjs';
import { loadDelivery, print, resolveDeliveryId } from './_shared.mjs';

export default async function run(args, ctx) {
  if (args[0] !== 'render') throw new EngineError('USAGE', `canvas: unknown action '${args[0] ?? ''}'. Actions: render`, 1);
  const id = resolveDeliveryId(ctx);
  const state = loadDelivery(ctx, id);
  store.writeDeliveryFile(ctx.projectDir, id, 'canvas.html', renderCanvas(state, ctx));
  const abs = path.join(store.paths(ctx.projectDir, id).dir, 'canvas.html');
  const rel = path.relative(ctx.projectDir, abs).split(path.sep).join('/');
  print(ctx, { path: rel, absolutePath: abs }, `Board written: ${rel}\nOpen it in a browser, or publish it with the plan-canvas skill.`);
  return 0;
}
