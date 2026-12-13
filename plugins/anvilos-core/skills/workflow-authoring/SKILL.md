---
name: workflow-authoring
description: >-
  Designs Anvilos workflows as portable Markdown playbooks and native dynamic workflow modules (*.js with export const
  meta). Use when creating or modifying a workflow.
---

# Workflow Authoring

## Purpose
Turn a repeated multi-phase job into a workflow that can be followed step by step, resumed after interruption, and never authorises more than its phases need.

## When to use
- A job has several phases or parallel analysis steps that recur (audit, feature delivery, release readiness).
- An existing workflow needs a new phase, agent or output.
- Not for one-off plans: use `writing-plans` (installed, else `anvilos-core:engineering-methods`). Not for single skills: use `anvilos-core:skill-authoring`.

## Method
1. **Define inputs, phases and outputs:** what the workflow needs, each phase's goal and what it hands to the next, and the final deliverable.
2. **Write the portable playbook first** in `docs/anvilos/workflows/<name>.md`: a `# Title`, prerequisites, numbered phases with entry and exit criteria, the agents or skills per phase, approval points and the final report. This works in any session.
3. **Write the native module** (optional) in `plugins/<plugin>/workflows/<name>.js`:
   - the first statement is `export const meta = { name, description, phases: [{ title }] }`;
   - the body uses only the provided globals: `agent`, `parallel`, `pipeline`, `phase`, `log` and `args`;
   - each `agent(...)` prompt is a bounded task with its scope, its outputs and the line that it may not perform production, destructive or external-write operations;
   - each step names the specialist (`agentType: "<plugin>:<agent>"`), puts `args.target` (and `args.brief` when given) in the prompt, and passes a `schema` so the result comes back validated and compact;
   - `parallel()` takes functions (`() => agent(...)`), not promises; use a barrier only where the next step needs every result (a synthesis step), and pass an earlier step's output (for example a codebase map) to later steps instead of having each agent rediscover it.
4. **Keep fan-out bounded:** a small number of agents per phase, read-only analysis where possible, and a merge step that reconciles their findings.
5. **Make it resumable:** record each phase's outcome in the delivery (tasks, evidence, artifacts) so a resumed session can see which phases are finished; native modules don't persist results themselves, so the playbook says how to resume (`anvilos-core:workflow-resume`).
6. **Put approvals at phase boundaries:** the workflow stops and asks; it never records approval itself.
7. **Validate:** the repo validator parses each module's meta and body; add or update an eval scenario when behaviour changes.

## Decision rules
- **The playbook is the source of truth;** the native module is an accelerator that needs the Workflow tool and the user's opt-in.
- **Workflows coordinate; they don't authorise:** sensitive operations still need the user's approval in the delivery.
- **No hidden side effects** in a module: no file writes or network calls outside its agents' bounded tasks.
- **Phase names match** between the playbook, `meta.phases` and `phase(...)` calls.
- **Small fan-out** over large: every agent costs context and money.

## Checklist
- [ ] Inputs, phases and outputs defined.
- [ ] Playbook written in `docs/anvilos/workflows/`.
- [ ] Native module starts with `export const meta` and uses only the provided globals.
- [ ] Agent prompts are bounded and forbid sensitive operations.
- [ ] Phases resumable; approvals at boundaries.
- [ ] Validator, tests and relevant evals pass.

## Anti-patterns
- **A native module with no playbook,** so sessions without the Workflow tool can't run it.
- **Dozens of agents** for a job three could do.
- **Agents told to "fix everything"** with no scope.
- **Recording approvals inside the workflow.**
- **Phase titles that drift** between meta and code.

## Verification and evidence
- `npm run validate` checks that each module's meta is the first statement and its body parses; `npm run evals` runs the orchestration scenarios; inside a delivery, record them with `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" evidence run --task <id> --kind test -- npm run evals`.
- Update `docs/anvilos/WORKFLOW-CATALOG.md` by hand (it has no generator) and regenerate the capability audit when a workflow is added.

## Example
A "dependency-upgrade" workflow: the playbook has three phases (inventory, upgrade in batches, verify) with an approval before merging. The native module's meta lists the same three phases; the inventory phase runs two read-only agents in `parallel` (supply-chain auditor and codebase scout), and the upgrade phase is left to the implementer agent through the orchestrator. The validator first failed because a comment came before `export const meta`; moving it below fixed the parse.

## Handoffs
- One-off implementation plans → `writing-plans` (installed, else `anvilos-core:engineering-methods`).
- Delegation contracts for agents → `anvilos-core:delivery-orchestrator`.
- Running agents in parallel safely → `anvilos-core:parallel-agent-work`.
- Resuming an interrupted workflow → `anvilos-core:workflow-resume`.
