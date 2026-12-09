// Request/Project classification → delivery path, lifecycle phases, gates and contract depth.
import { EngineError } from './errors.mjs';
import { loadData } from './data.mjs';
import { SIZES, RISKS, QUESTION_IDS } from './schema.mjs';

export function deliveryTypes() { return Object.keys(loadData('delivery-paths').types); }

/**
 * classify({ type, size, risk, greenfield, layers }, config)
 *   → { path, phases, gates, contractDepth: { required, optional }, playbook, nativeWorkflow }
 */
export function classify(input, config) {
  const data = loadData('delivery-paths');
  const { type, size, risk, greenfield = false, layers = [] } = input || {};
  const mapping = data.types[type];
  if (!mapping) throw new EngineError('BAD_CLASSIFICATION', `unknown type '${type}'. Known types: ${Object.keys(data.types).join(', ')}`, 1);
  if (!SIZES.includes(size)) throw new EngineError('BAD_CLASSIFICATION', `size must be one of ${SIZES.join(', ')}`, 1);
  if (!RISKS.includes(risk)) throw new EngineError('BAD_CLASSIFICATION', `risk must be one of ${RISKS.join(', ')}`, 1);
  const pathId = greenfield ? mapping.greenfield : mapping.brownfield;
  const p = data.paths[pathId];

  // A path may fix its own contract depth (`contractRequired`) and gates (`gates`); otherwise size decides.
  const depthRule = p.contractRequired ?? data.contractDepth[size].required;
  let required = depthRule === 'all' ? [...QUESTION_IDS] : [...depthRule];
  const q09 = data.contractDepth.q09RequiredWhen;
  if (!p.contractRequired && (q09.sizes.includes(size) || layers.some(l => q09.layers.includes(l))) && !required.includes('q09')) required.push('q09');
  required = QUESTION_IDS.filter(q => required.includes(q));
  const optional = QUESTION_IDS.filter(q => !required.includes(q));

  const gates = p.gates ?? config?.gates?.bySize?.[size] ?? loadData('gates').bySize[size];
  return { path: pathId, phases: [...p.phases], gates: [...gates], contractDepth: { required, optional }, playbook: p.playbook, nativeWorkflow: p.nativeWorkflow };
}
