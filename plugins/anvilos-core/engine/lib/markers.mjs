// Generated-block markers: regenerate data-derived sections while preserving human-written text.
// Blocks may be named (e.g. 'report', 'impact') so several generators can share one file.
const start = (name) => `<!-- anvilos:generated:start${name ? ` ${name}` : ''} -->`;
const end = (name) => `<!-- anvilos:generated:end${name ? ` ${name}` : ''} -->`;
export const START = start();
export const END = end();

/** Wrap content in generated markers (no-op if it is already wrapped with the same name). */
export function wrapGenerated(content, name = null) {
  const c = String(content).trim();
  return c.startsWith(start(name)) ? `${c}\n` : `${start(name)}\n${c}\n${end(name)}\n`;
}

/**
 * Replace the named generated block inside `existing` with `block`.
 * When `existing` is empty or lacks that block, the block is appended after existing text.
 */
export function replaceGenerated(existing, block, name = null) {
  const b = wrapGenerated(block, name);
  if (existing == null || existing === '') return b;
  const s = existing.indexOf(start(name));
  const e = s >= 0 ? existing.indexOf(end(name), s) : -1;
  if (s >= 0 && e > s) return existing.slice(0, s) + b.trimEnd() + existing.slice(e + end(name).length);
  return `${existing.replace(/\s*$/, '')}\n\n${b}`;
}
