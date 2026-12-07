// Secret redaction for captured logs and generated reports.
const R = '[REDACTED]';

const RULES = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, () => '[REDACTED PRIVATE KEY]'],
  [/\bAKIA[0-9A-Z]{16}\b/g, () => R],
  [/\bghp_[A-Za-z0-9]{36}\b/g, () => R],
  [/\bgh[ousr]_[A-Za-z0-9]{36,}\b/g, () => R],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/g, () => R],
  [/\beyJ[A-Za-z0-9_-]{5,}\.eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]+/g, () => R],
  [/\bsk-[A-Za-z0-9_-]{20,}/g, () => R],
  [/\b[sr]k_(live|test)_[A-Za-z0-9]{16,}/g, () => R],
  [/\bglpat-[A-Za-z0-9_-]{20,}/g, () => R],
  [/\bAIza[0-9A-Za-z_-]{35}/g, () => R],
  [/\bnpm_[A-Za-z0-9]{36}/g, () => R],
  [/\bBasic\s+[A-Za-z0-9+/]{8,}={0,2}/g, () => `Basic ${R}`],
  [/\bxox[baprs]-[A-Za-z0-9-]{10,}/g, () => R],
  [/\bBearer\s+[A-Za-z0-9._~+/-]{10,}=*/g, () => `Bearer ${R}`],
  [/(\b[a-z][a-z0-9+.-]*:\/\/)[^\s/:@]+:[^\s/@]+@/gi, (_m, scheme) => `${scheme}${R}@`],
  [/\b([A-Za-z0-9_]*?(?:password|passwd|passphrase|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|credentials?|(?<![A-Za-z])pass(?![a-z]))[A-Za-z0-9_]*)(["']?)(\s*[=:]\s*)("[^"]*"|'[^']*'|[^\s"',}]+)/gi, (_m, key, q, sep) => `${key}${q}${sep}${R}`],
];

/** Replace secret-looking substrings with [REDACTED]. Pure; safe on any string. */
export function redact(text) {
  let out = String(text ?? '');
  for (const [re, fn] of RULES) out = out.replace(re, fn);
  return out;
}
