# Spike R1/R2: plugin-root substitution and PreToolUse "ask"

- **Date:** 2026-12-03
- **Environment:** Claude Code 2.1.332, Windows 11, Node v26.7.0
- **Method:** a throwaway plugin loaded with `claude -p --plugin-dir <tmp>/spike` (session only; no settings changed) on model `claude-haiku-5-5`. The temp plugin was deleted afterwards.

## R1: Is `${CLAUDE_PLUGIN_ROOT}` substituted in command and skill text?

| Probe | Command | Observed |
|---|---|---|
| Command body `node "${CLAUDE_PLUGIN_ROOT}/probe.mjs"` | `claude -p "/spike:where" --plugin-dir <tmp>/spike "--allowedTools=Bash(node:*)"` | `PROBE_OK C:\…\scratchpad\spike`: substituted and executed |
| Skill body containing `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_SKILL_DIR}` | `claude -p "Use the probe skill and report the two bracketed values exactly." --plugin-dir <tmp>/spike` | `PLUGIN_ROOT_VALUE=[C:/…/spike]`, `SKILL_DIR_VALUE=[C:/…/spike/skills/probe]`: both substituted |

**Decision:** `ENGINE_CMD = node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs"` for every `anvilos-core` skill and command.

`${CLAUDE_PLUGIN_ROOT}` resolves to the plugin *containing* the file. Commands in `anvilos-quality` and `anvilos-operations` therefore cannot address `anvilos-core`'s engine directly, because the installed cache path of a sibling plugin includes a version directory. **Decision:** those commands delegate engine work to `anvilos-core` skills (the `delivery-orchestrator` "Quality and evidence" procedure, or `anvilos-status`). Inside those skills the substitution points at `anvilos-core`. When `anvilos-core` is not installed, they say "evidence not recorded (anvilos-core engine unavailable)".

## R2: Is the PreToolUse `ask` JSON shape honoured?

The hook printed `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"SPIKE-GUARD"}}` for a Bash command containing `spike-sensitive`.

Observed in `claude -p --permission-mode default`: the Bash call did not run, and the model received an error containing `SPIKE-GUARD`. `permission_denials` listed the call. In non-interactive print mode an "ask" can't be answered, so it becomes a denial carrying our reason. In an interactive session it is a permission prompt; that is verified in the Task 18 smoke install if observable.

**Decision:** keep the documented JSON shape. The guard emits only `ask`.

## Side note

The CLI warned that the current sign-in expires between 2026-12-04 and 2026-12-07. The Task 18 smoke install must run before then, or after re-authentication.
