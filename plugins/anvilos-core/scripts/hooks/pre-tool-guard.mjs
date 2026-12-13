#!/usr/bin/env node
// PreToolUse (Bash/PowerShell) guard: escalates sensitive operations to a permission prompt. Fails open (prints nothing).
import { readFileSync } from 'node:fs';
try {
  const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
  const { guardDecision } = await import('../../engine/lib/guard.mjs');
  const out = guardDecision(input);
  if (out && out.hookSpecificOutput?.permissionDecision === 'ask') process.stdout.write(JSON.stringify(out));
} catch {
  // Fail open: Claude Code's normal permission rules still apply.
}
