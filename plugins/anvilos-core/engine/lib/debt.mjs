// Debt ledger: explicit `shortcut:` / `anvilos-debt:` markers with an optional "| upgrade when: <trigger>".
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { listProjectFiles } from './paths.mjs';

const MARKER = /(?:shortcut|anvilos-debt):\s*(.+)/i;
const SKIP_DIR = /(^|\/)(node_modules|vendor|dist|build|\.git|\.next|coverage)(\/|$)/;
const SKIP_EXT = /\.(png|jpe?g|gif|webp|pdf|zip|lock)$/i;

/** scanDebt(projectDir) → { generatedAt, root, count, missingUpgradeTrigger, findings[], policy }. Never reads .env files. */
export function scanDebt(projectDir, now = () => new Date().toISOString()) {
  const findings = [];
  for (const rel of listProjectFiles(projectDir)) {
    if (SKIP_DIR.test(rel) || SKIP_EXT.test(rel)) continue;
    let data;
    try { data = readFileSync(path.join(projectDir, rel)); } catch { continue; }
    if (data.length > 2_000_000 || data.includes(0)) continue;
    data.toString('utf8').split(/\r?\n/).forEach((line, i) => {
      const m = MARKER.exec(line);
      if (!m) return;
      const parts = m[1].trim().split(/\|\s*upgrade when:\s*/i);
      const upgradeTrigger = parts[1]?.trim() || null;
      findings.push({ file: rel, line: i + 1, marker: line.trim(), description: parts[0].trim(), upgradeTrigger, hasUpgradeTrigger: Boolean(upgradeTrigger) });
    });
  }
  return {
    generatedAt: now(), root: projectDir, count: findings.length,
    missingUpgradeTrigger: findings.filter(f => !f.hasUpgradeTrigger).length, findings,
    policy: 'Markers identify deliberate limitations; they do not excuse security, privacy, or data-integrity omissions.',
  };
}
