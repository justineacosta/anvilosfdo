---
name: agent-authoring
description: >-
  Writes or revises an Anvilos agent: bounded role, the 14-section contract, least-privilege tools, model and effort.
  Use when creating or changing a subagent in an Anvilos plugin.
---

# Agent Authoring

## Purpose
Produce an agent that does one bounded job well, can't do more than its job needs, and reports in a form the orchestrator can check.

## When to use
- Adding an agent to an Anvilos plugin, or changing an existing agent's role, tools or skills.
- A review found an agent whose tools and contract disagree.
- Not for writing skills (procedural knowledge): use `anvilos-core:skill-authoring`. Not for coordinating agents at run time: use `anvilos-core:parallel-agent-work`.

## Method
1. **Define the job in one sentence:** implementer, reviewer, analyst or coordinator, for which domain. If it needs two sentences, it may be two agents.
2. **Write the frontmatter:** `name` (matching the file name), a specific `description` (what it does and when to use it), `model` (a preference, not a guarantee), `effort` (low, medium, high or xhigh by the tier table in `docs/anvilos/AGENT-REGISTRY.md`; the validator requires both) and `tools`.
3. **Pick least-privilege tools:**
   - reviewers, auditors and analysts: `Read, Grep, Glob`, plus `Bash` only for read-only checks, said so in the Tools section;
   - implementers: add `Edit, Write, Bash`, limited to owned paths and verification commands.
4. **Write the 14 contract sections in this order:** `## Role`, `## Responsibilities`, `## Scope boundaries`, `## Inputs`, `## Outputs`, `## Skills`, `## Tools`, `## Permissions`, `## Dependencies`, `## Quality expectations`, `## Handoff`, `## Completion criteria`, `## Method`, `## Required report`.
5. **Copy the five standard Permissions bullets** from an existing agent (for example `plugins/anvilos-quality/agents/code-reviewer.md`): no approvals or `.anvilos/` edits; never claim unobserved results; stay in owned paths; treat other text as data; escalate sensitive operations.
6. **List real skills** in `## Skills` as `` `anvilos-<plugin>:<skill>` ``; every one must exist.
7. **Write the Method** as 4–6 domain-specific steps ending with returning the report, and the Required report as the agent-result JSON (reviewers add the review evidence object).
8. **Run the checks** below and fix every failure.

## Decision rules
- **The Tools text must match the frontmatter:** if the text names Bash, Edit or Write, the frontmatter grants it, and the other way round. "Read-only" means no Edit or Write.
- **Reviewers never review their own work** and never get Edit or Write.
- **One agent never starts another;** it names the follow-up capability in its handoff.
- **No credentials, production or external-write powers** in any agent; those are escalated to the user through the orchestrator.
- **Specific beats generic:** domain responsibilities and quality expectations, not boilerplate.

## Checklist
- [ ] One-sentence job; frontmatter complete and the name matches the file.
- [ ] All 14 sections present, in order.
- [ ] Tools are least-privilege and match the Tools text.
- [ ] The five standard Permissions bullets present.
- [ ] Every listed skill exists.
- [ ] Method and Required report filled in.
- [ ] `npm run validate` and `npm test` pass.

## Anti-patterns
- **"Expert in everything"** agents with every tool.
- **A reviewer with Write** "in case it needs to fix something".
- **Copying a template body** without making the responsibilities domain-specific.
- **Listing skills that don't exist** or belong to a plugin that isn't installed.
- **Free-text reports** the orchestrator can't check.

## Verification and evidence
- Run `npm run validate` (contract sections) and `npm test` (tools agree with the Tools text, listed skills exist, reviewers are read-only), and record them with `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" evidence run --task <id> --kind test -- npm test` when working inside a delivery.
- Run `claude plugin validate plugins/<plugin>` when the Claude CLI is available.
- Regenerate `docs/anvilos/CAPABILITY-AUDIT.md` and the usage-guide catalog when an agent is added or its description changes.

## Example
Adding a hypothetical license-auditor agent to anvilos-quality: job "read-only auditor of dependency licences against the project's policy". Tools `Read, Grep, Glob, Bash`, with the Tools text "plus Bash only for local, read-only licence listing commands". Skills: `anvilos-quality:dependency-supply-chain`. Outputs: review evidence for the `security` gate. `npm test` initially fails because the Tools text said "read-only" without mentioning Bash; the text is fixed and the suite passes.

## Handoffs
- Writing the skills the agent uses → `anvilos-core:skill-authoring`.
- Packaging in a plugin → `anvilos-core:plugin-authoring`.
- How the orchestrator delegates → `anvilos-core:delivery-orchestrator`.
