import { EngineError } from './errors.mjs';

export const DELIVERY_ID_RE = /^[a-z0-9][a-z0-9._-]{0,79}$/;
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;
export const RECORD_PREFIXES = ['REQ', 'ST', 'CR', 'T', 'APR', 'RISK', 'EV', 'ART', 'DEC'];

/** Validate a delivery id (lowercase, safe as a directory name on every OS). */
export function assertDeliveryId(id) {
  if (typeof id !== 'string' || !DELIVERY_ID_RE.test(id) || WINDOWS_RESERVED.test(id)) {
    throw new EngineError('BAD_ID', `Invalid delivery id ${JSON.stringify(id)}. Use 1–80 lowercase letters, digits, dot, underscore or hyphen, starting with a letter or digit.`, 1);
  }
  return id;
}

/** Next sequential id for a record list, e.g. nextId([{id:'T-001'}], 'T') → 'T-002'. */
export function nextId(records, prefix) {
  if (!RECORD_PREFIXES.includes(prefix)) throw new EngineError('BAD_PREFIX', `Unknown record prefix ${prefix}`, 1);
  const re = new RegExp(`^${prefix}-(\\d+)$`);
  let max = 0;
  for (const r of records || []) {
    const m = re.exec(r?.id || '');
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}-${String(max + 1).padStart(3, '0')}`;
}

/** Find a record by id or throw a usage error naming the kind. */
export function findRecord(records, id, kind) {
  const rec = (records || []).find(r => r.id === id);
  if (!rec) throw new EngineError('NOT_FOUND', `${kind} '${id}' not found`, 1);
  return rec;
}
