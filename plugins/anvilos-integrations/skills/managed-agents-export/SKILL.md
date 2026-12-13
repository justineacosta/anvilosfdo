---
name: managed-agents-export
description: >-
  Exports Anvilos agents and their skills as Claude Managed Agents files for `ant apply`: model and effort mapped,
  toolset limited to the agent's own tools, web off. Files only, never applied. Use when running an Anvilos specialist
  as a hosted Managed Agent.
---

# Managed Agents export

## Purpose
Run an Anvilos specialist (for example `security-reviewer` or `codebase-scout`) as a Claude Managed Agent, Anthropic's hosted agent harness with a per-session sandbox, without hand-translating its model, effort, tools, skills and contract.

## When to use
- The user wants an Anvilos agent to run on Managed Agents: long-running or scheduled work, a hosted sandbox, or sessions driven from their own application.
- Not for running agents inside Claude Code: those already work as subagents.
- Not for applying or deploying anything: the export writes files; the user runs `ant apply`.

## Method
1. **Confirm the details with the user:** which agents (`plugin:agent` names from `registry scan`, or `all`), the output folder, and whether they already keep Managed Agents files there.
2. **Export** via `anvilos-core:delivery-orchestrator`'s engine command: `export managed-agents --agents <plugin:agent,…|all> --out <dir>`. It writes:
   - `agents/<name>.md`: frontmatter with `name`, `description`, `model: {id, effort}` (the agent's alias mapped to the current model ID; effort from the agent), `tools` (`agent_toolset_20260401` with the tools the agent doesn't have, and both web tools, disabled), `skills` (relative paths) and `metadata.source`; the body is a short preamble plus the agent's own contract as the system prompt;
   - `skills/<skill>/`: the bundled Anvilos skills the agent names (installed third-party skills are never copied);
   - `environments/anvilos.yaml`: a cloud environment with `limited` networking and package managers allowed.
3. **Review with the user:** the model and effort per agent, the disabled tools, and the environment's networking. Change the files, not the export, if they want something different.
4. **Hand over the apply step:** from the output folder, `ant apply --dry-run -v agents/<name>.md environments/anvilos.yaml` prints the plan. The user applies it; without a terminal `ant apply` needs `--yes`, which is their approval, not yours. Commit `claude-lock.json` afterwards.
5. **Explain what changes outside Anvilos:** sessions have no Anvilos engine, so gates, evidence and approvals are not recorded; suggest a session budget for long runs.

## Decision rules
- **Files only.** Never call the Managed Agents API or run `ant apply` without the user's go-ahead on the dry-run plan; never add `--force` or `--prune` yourself.
- **Never overwrite** existing files: the export refuses (exit 2) unless the user reviewed them and asks for `--force`.
- **Web tools stay off** unless the user enables one for a stated need, with allowed domains.
- **Data handling:** Managed Agents is a beta, is not eligible for zero data retention or HIPAA, and keeps session history until deleted. Say so before the user applies.
- **Secrets** go into vaults, never into agent files or prompts.

## Checklist
- [ ] Agents, output folder and existing files confirmed with the user.
- [ ] Export run; files listed back to the user.
- [ ] Model, effort, tools and networking reviewed.
- [ ] Dry-run plan shown; the user applies it.
- [ ] Data-retention, cost and "no Anvilos gates in sessions" caveats stated.

## Anti-patterns
- **Applying for the user** or adding `--yes` without their approval of the plan.
- **Enabling every tool** for a read-only reviewer.
- **Copying credentials** into an agent file or the system prompt.
- **Claiming Anvilos governance** (gates, evidence) inside a Managed Agents session.

## Verification and evidence
- The export prints every file it wrote and the exact dry-run command; show both to the user.
- `ant apply --dry-run -v` is the check before anything is created; its plan, not the export, is what the user approves.
- Inside a delivery, record the export as an artifact via `anvilos-core:delivery-orchestrator` (`artifact add`, type `design-spec`) if the user wants it tracked.

## Example
The user wants a nightly security review of their main branch. Export `anvilos-quality:security-reviewer` to `managed-agents/`: the agent file uses `claude-opus-5-5` at `xhigh`, bash, write, edit and web disabled, and the four security skills are copied. The user reviews it, runs the dry-run, applies it, and adds a scheduled deployment and a session budget themselves.

## Handoffs
- Choosing which agent fits the job → `anvilos-core:anvilos`.
- Tools and credentials the agent needs → `anvilos-integrations:tool-discovery` and `anvilos-integrations:mcp-integration`.
- Security review of the setup → `anvilos-quality:security-engineering`.
