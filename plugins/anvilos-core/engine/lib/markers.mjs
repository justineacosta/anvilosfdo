// Generated-block markers: regenerate data-derived sections while preserving human-written text.
export const START = '<!-- anvilos:generated:start -->';
export const END = '<!-- anvilos:generated:end -->';

/** Wrap content in generated markers (no-op if it already starts with START). */
export function wrapGenerated(content) {
  const c = String(content).trim();
  return c.startsWith(START) ? `${c}\n` : `${START}\n${c}\n${END}\n`;
}

/**
 * Replace the generated block inside `existing` with `block` (which includes markers).
 * When `existing` is null or has no markers, the block is appended after existing text.
 */
export function replaceGenerated(existing, block) {
  const b = wrapGenerated(block);
  if (existing == null || existing === '') return b;
  const s = existing.indexOf(START);
  const e = existing.indexOf(END);
  if (s >= 0 && e > s) return existing.slice(0, s) + b.trimEnd() + existing.slice(e + END.length);
  return `${existing.replace(/\s*$/, '')}\n\n${b}`;
}
