// guard: check "<command>"  — show how the PreToolUse guard classifies a command
import { EngineError } from '../lib/errors.mjs';
import { classifyCommand, guardDecision } from '../lib/guard.mjs';
import { print } from './_shared.mjs';

export default async function run(args, ctx) {
  if (args[0] !== 'check' || !args[1]) throw new EngineError('USAGE', 'usage: guard check "<command>" [--json]', 1);
  const command = args.slice(1).join(' ');
  let extra = [];
  try { extra = ctx.config.sensitiveOperations?.extraPatterns || []; } catch { /* defaults */ }
  const classification = classifyCommand(command, extra);
  const decision = guardDecision({ tool_name: 'Bash', tool_input: { command }, cwd: ctx.projectDir });
  print(ctx, { command, classification, decision }, o => o.classification.sensitive ? `SENSITIVE (${o.classification.class}, ${o.classification.rule}) → Claude Code will ask.\n${o.decision.hookSpecificOutput.permissionDecisionReason}` : 'Not sensitive: normal permission rules apply.');
  return 0;
}
