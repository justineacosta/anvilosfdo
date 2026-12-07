// Agent Safety enforcement: classify Bash commands and escalate sensitive ones to a permission prompt.
// The guard only ever returns 'ask' (or nothing). It never allows or denies on the user's behalf.
import { loadData } from './data.mjs';
import { getActive, load, loadConfig } from './store.mjs';
import { approvalStatus } from './approvals.mjs';

export const GUARDED_TOOLS = ['Bash', 'PowerShell'];
let compiled = null;
function rules() {
  compiled ??= loadData('sensitive-operations').patterns.map(p => ({ ...p, re: new RegExp(p.pattern, 'i') }));
  return compiled;
}

/** classifyCommand(command, extraPatterns) → { sensitive, rule, class } */
export function classifyCommand(command, extraPatterns = []) {
  const cmd = String(command || '');
  for (const r of rules()) if (r.re.test(cmd)) return { sensitive: true, rule: r.id, class: r.class };
  for (const p of extraPatterns || []) {
    try { if (new RegExp(p, 'i').test(cmd)) return { sensitive: true, rule: `project:${p}`, class: 'custom' }; } catch { /* invalid patterns are rejected by config validation */ }
  }
  return { sensitive: false, rule: null, class: null };
}

function deliveryNote(cwd) {
  let id = null;
  try { id = getActive(cwd); } catch { /* none */ }
  if (!id) return 'No active Anvilos delivery.';
  try {
    const s = load(cwd, id);
    const rel = approvalStatus(s, { projectDir: cwd }).find(a => a.gate === 'release');
    const relText = rel.status === 'approved' ? 'release gate approved' : rel.status === 'not-required' ? 'release gate not part of this delivery' : rel.status === 'stale' ? `release gate stale (${rel.reason || 'changed since approval'}); re-approval needed` : 'release gate NOT approved';
    const ops = s.approvals.filter(a => a.op && a.decision === 'approved').map(a => `${a.op}→${a.target}`);
    return `Active delivery ${id}: ${relText}, readiness ${s.acceptance.releaseReadiness}${ops.length ? `; recorded operation approvals: ${ops.join(', ')}` : '; no operation approvals recorded'}.`;
  } catch { return `Active delivery ${id}: state could not be read.`; }
}

/** guardDecision(hookInput) → PreToolUse hook output object, or null when not sensitive. */
export function guardDecision(input) {
  if (!input || !GUARDED_TOOLS.includes(input.tool_name)) return null;
  const cwd = input.cwd || process.cwd();
  let extra = [];
  try { extra = loadConfig(cwd).sensitiveOperations?.extraPatterns || []; } catch { /* default patterns only */ }
  const c = classifyCommand(input.tool_input?.command, extra);
  if (!c.sensitive) return null;
  return {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'ask',
      permissionDecisionReason: `Anvilos: ${c.class} operation (${c.rule}). ${deliveryNote(cwd)} Confirm only if you intend this exact operation on this target.`,
    },
  };
}
