# Anvilos Architecture

## 1. Design goals

Anvilos is a Claude Code-first, modular software engineering operating system. Its architecture is intentionally layered:

- **Marketplace**: discovery and installation of independently packaged plugins.
- **Plugins**: installable capability domains with manifests and version boundaries.
- **Skills**: procedural knowledge invoked explicitly or selected by the model.
- **Agents**: bounded specialist workers with declared tool permissions.
- **Commands**: user-facing slash-command entry points.
- **Workflows**: multi-stage coordination using dynamic workflow modules where supported and Markdown playbooks as fallback.
- **Hooks**: small lifecycle helpers that add local context, not hidden automation.
- **Scripts**: deterministic, testable utilities for operations that should not depend on model reasoning.
- **Schemas/state**: machine-readable checkpoint formats for resumability.
- **Tests/evals**: structural validation and behavioral quality checks.

## 2. Plugin map

| Plugin | Domain | Typical dependency |
|---|---|---|
| anvilos-core | Discovery, orchestration, methods, state, authoring | Base layer |
| anvilos-engineering | Product and application engineering | anvilos-core |
| anvilos-quality | Verification and risk controls | anvilos-core |
| anvilos-operations | Delivery and production operations | anvilos-core |
| anvilos-seo | Search visibility and discovery | anvilos-core |
| anvilos-integrations | External systems and MCP | anvilos-core |
| anvilos-domain-packs | Optional product and industry domains | anvilos-core |

Plugins are separate so projects can install only the capabilities they need. Shared conventions are documented rather than enforced through hidden global state.

## 3. Component responsibilities

### Skills
Skills describe how to approach a type of work. They should be loaded progressively and contain activation rules, inputs, steps, outputs, safety boundaries, and handoffs. Deep reference material belongs in `references/` rather than in a giant root instruction file.

### Agents
Agents are delegated workers. Their frontmatter declares name, description, model preference, and tools. Reviewers are read-only by default. Writers receive file-write tools only when needed and must have a scoped task.

### Commands
Commands provide concise user-invocable entry points. They delegate to skills rather than duplicate their procedures.

### Workflows
Dynamic JavaScript workflows coordinate agent tasks where the Claude Code environment supports them. Markdown playbooks in `docs/workflows/` are the portable fallback and the source of human-readable phase contracts.

### Hooks
The initial hooks are SessionStart and SubagentStart context helpers. They are local, bounded, network-free, and do not edit files. Hooks must not silently launch agents, install tools, read secrets, deploy, or mutate user data.

### Scripts
Scripts implement deterministic behavior: project inventory, workflow state, debt scanning, local validation, plugin install preview, and local SEO file checks. Prefer scripts over asking a model to perform deterministic parsing.

## 4. End-to-end lifecycle

1. Discovery and requirements.
2. Existing application audit.
3. Architecture and UX/design planning.
4. Implementation plan and approvals.
5. Bounded engineering tasks.
6. Integration and workflow wiring.
7. Independent security, quality, accessibility, and performance review.
8. Release readiness and operational preparation.
9. Explicit production approval and controlled release.
10. Observability, documentation, handoff, and maintenance.

Small changes can skip non-applicable phases, but skipping is a documented decision, not a silent omission. Security, data integrity, and production approval gates cannot be bypassed merely to save time.

## 5. Dependency direction

`anvilos-core` owns shared process contracts. Specialist plugins can depend conceptually on core skills, but no specialist should require every other plugin. SEO must remain independently useful. Optional domain packs are loaded only when applicable. External integrations are adapters, not mandatory runtime dependencies.

## 6. Full Delivery Orchestrator (0.2.0)

`anvilos-core` now ships a deterministic delivery engine (`plugins/anvilos-core/engine/`), driven by the `delivery-orchestrator` skill. The engine is the single writer of `.anvilos/deliveries/<id>/delivery.json`. It enforces:
- the ten-question Delivery Intelligence Contract
- approval gates
- requirement traceability
- evidence-based task completion
- quality gates and release readiness
- budgets
- read-only recovery

Hooks add an active-delivery brief at session start, and a PreToolUse guard that asks before sensitive commands. See [ORCHESTRATOR.md](ORCHESTRATOR.md).

## 7. Workflow state (v0.1.0)

The v0.1.0 workflow state helper stores a versioned JSON record under the target repository's `.anvilos/state/workflows/`. Version 0.2.0 deliveries use `.anvilos/deliveries/<id>/` instead (see WORKFLOW-STATE.md); v0.1.0 records convert with `delivery import-workflow`. It stores decisions, assumptions, blockers, artifacts, phases, timestamps, and an event history. It is a local convenience, not a source of truth stronger than the actual repository and test evidence. Resumption must reconcile the saved record with current files and Git state.

## 8. Portability

The first implementation targets Claude Code plugin conventions. The internal skill/agent/workflow concepts are kept explicit so future adapters can target other runtimes. No cross-platform support is claimed until the target platform's manifest, invocation, and permission semantics are tested.
