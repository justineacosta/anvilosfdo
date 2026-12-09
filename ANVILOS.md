# Anvilos

**Anvilos is a modular, Claude Code-first AI Software Engineering Operating System.** It combines specialist plugins, skills, agents, commands, dynamic workflows, hooks, deterministic scripts, quality gates, and project-level workflow state.

The goal is not to make every task use every capability. Anvilos discovers what is available and selects the smallest safe set needed for the current work.

**Inventory (0.4.2):**
- 7 plugins
- 99 skills, 57 specialist agents, all with full contracts (16 routed by default), 22 slash commands
- 13 dynamic workflows, 23 playbooks, 9 templates, 11 integration guides
- the Full Delivery Orchestrator engine

## Full Delivery Orchestrator

`/anvilos-core:delivery <goal>` starts a governed delivery. The `delivery-orchestrator` skill classifies the work, records requirements, risks and tasks through a deterministic engine, and works through the ten Delivery Intelligence questions. It also:
- stops at approval gates, recording only the user's own words;
- treats a task as done only when verification actually ran and passed on the current files;
- computes release readiness from evidence;
- never deploys by itself.

Related commands:
- `/anvilos-core:plan`: plan only, up to the implementation gate
- `/anvilos-core:status`
- `/anvilos-core:resume`: reconciliation (changes no work state), then continue
- `/anvilos-core:impact`
- `/anvilos-core:improve`
- `/anvilos-engineering:design-handoff <canvas link> | check`: hand off a Claude Design canvas (snapshot, tokens, component map, one task per screen, design gate, fidelity review) and keep it in sync

Plain words work too. "use anvilos" or "anvilos help" loads the `anvilos` router, which offers to resume an active delivery or shows the command menu. "use anvilos to <task>" starts a governed delivery.

**New here? Start with the [usage guide](docs/anvilos/USAGE-GUIDE.md)**: setup, a verified walkthrough, and an example for every command, workflow and plugin. Architecture: [docs/anvilos/ORCHESTRATOR.md](docs/anvilos/ORCHESTRATOR.md).

## Included architecture

| Plugin | Responsibility |
|---|---|
| `anvilos-core` | Orchestration, discovery, planning, TDD, debugging, agent coordination, workflow state, authoring, and status |
| `anvilos-engineering` | Product discovery, requirements, architecture, design systems, Plan Canvas, database, APIs, frontend, backend, and full-stack wiring |
| `anvilos-quality` | Security, threat modeling, testing, code review, performance, accessibility, privacy, and supply chain |
| `anvilos-operations` | Deployment, release, CI/CD, migrations, observability, incidents, configuration, and maintenance |
| `anvilos-seo` | Technical/content SEO, schemas, sitemaps, local/international SEO, GEO, analytics, e-commerce, and competitor analysis |
| `anvilos-integrations` | MCP, GitHub, Vercel, Supabase, browser automation, webhooks, and third-party integrations |
| `anvilos-domain-packs` | Optional e-commerce, CRM/CMS, AI agents/automation, mobile, data, product, growth, game, and multi-tenant SaaS engineering |

## Start here

Requirements: Node.js 20+ for the Anvilos CLI. Python 3.10+ is needed only for the bundled SEO helper scripts. Claude Code must be installed to register/install plugins.

1. Extract or clone this repository.
2. Run a local structural check:

   ```bash
   node scripts/anvilos.mjs validate
   ```

3. Preview the installation (no settings are changed):

   ```bash
   node scripts/anvilos.mjs install --scope user --plugins all
   ```

4. To install all plugins for your user account, explicitly apply the preview:

   ```bash
   node scripts/anvilos.mjs install --scope user --plugins all --apply
   ```

5. To install into one project, run from that project directory:

   ```bash
   node /path/to/anvilos/scripts/anvilos.mjs install --scope project --plugins all --apply
   ```

   Use `--scope local` for local project settings. The Claude CLI controls the final installation behavior. Marketplace registration may be stored in user-level configuration even when a plugin is installed at project scope; inspect Claude Code's settings after installation.

6. Validate a plugin natively when the Claude CLI is available:

   ```bash
   claude plugin validate plugins/anvilos-core
   claude plugin validate plugins/anvilos-engineering
   claude plugin validate plugins/anvilos-quality
   claude plugin validate plugins/anvilos-operations
   claude plugin validate plugins/anvilos-seo
   claude plugin validate plugins/anvilos-integrations
   claude plugin validate plugins/anvilos-domain-packs
   ```

## First commands

Examples (plugin namespace is included by Claude Code):

- `/anvilos-core:delivery` — coordinate a delivery.
- `/anvilos-core:audit` — audit the application.
- `/anvilos-core:status` — inspect Anvilos and workflow state.
- `/anvilos-engineering:canvas` — start a visual planning canvas.
- `/anvilos-engineering:wire` — connect screens, forms, APIs, and workflows.
- `/anvilos-quality:security` — start a scoped security review.
- `/anvilos-quality:review` — review current changes.
- `/anvilos-operations:release` — prepare a release readiness assessment.
- `/anvilos-seo:audit` — start an SEO site audit.
- `/anvilos-integrations:integrate` — plan or implement an integration.

Exact slash-command discovery and namespace formatting are determined by the installed Claude Code version and plugin configuration.

## Workflow state

Orchestrated deliveries live in the target project's `.anvilos/deliveries/<id>/`. That folder is meant to be committed as the audit trail; see `docs/anvilos/WORKFLOW-STATE.md`. The v0.1.0 workflow helper below stores resumable workflow files under `.anvilos/state/workflows/`. This data is project-local and is not uploaded by Anvilos. Add `.anvilos/state/` to the project's ignore rules (the CLI does not modify another project's `.gitignore`).

```bash
node scripts/anvilos.mjs workflow init cartly-checkout --title "CartLy checkout integration"
node scripts/anvilos.mjs workflow show cartly-checkout
node scripts/anvilos.mjs workflow checkpoint cartly-checkout --phase requirements --status completed --note "Acceptance criteria reviewed"
node scripts/anvilos.mjs workflow resume cartly-checkout
```

The checkpoint helper records a local state update. It does not prove that a phase is complete; the coordinating agent must reconcile the record with repository evidence. Approval gates require an explicit `--approval approved` flag in the local helper and user confirmation in the conversation.

## Safety defaults

- Plugin installation is a dry run unless `--apply` is supplied.
- No MCP server, connector, paid service, or external integration is installed automatically.
- Hooks are context-only, local, bounded, and network-free.
- SEO utilities validate local files; `url_safety.py` performs DNS preflight only and **does not fetch URLs**.
- Database migrations, external writes, credential changes, destructive operations, and production deployment require explicit user approval.
- Native Claude Code validation is separate from Anvilos structural validation.

## Layout

```text
.claude-plugin/marketplace.json
plugins/
  anvilos-core/             # skills, agents, commands, workflows, hooks, scripts
  anvilos-engineering/
  anvilos-quality/
  anvilos-operations/
  anvilos-seo/              # offline/local SEO utilities
  anvilos-integrations/
  anvilos-domain-packs/      # optional domain capabilities
scripts/                  # local CLI, validation, inventory and docs builders (docs:catalog, docs:page)
schemas/                  # delivery, config and workflow state schemas
config/                    # example configuration
docs/anvilos/               # usage guide, architecture, workflows, security, source analysis
anvilos-tests/             # engine, CLI, hook, docs and utility tests
evals/orchestration/       # orchestration evaluation scenarios
```

## Documentation

- [docs/anvilos/USAGE-GUIDE.md](docs/anvilos/USAGE-GUIDE.md): setup, a verified walkthrough, and an example for every command, workflow and plugin.
- [docs/anvilos/ORCHESTRATOR.md](docs/anvilos/ORCHESTRATOR.md): the Full Delivery Orchestrator and its known limitations.
- [docs/anvilos/ARCHITECTURE.md](docs/anvilos/ARCHITECTURE.md): system design and plugin responsibilities.
- [docs/anvilos/WORKFLOW-CATALOG.md](docs/anvilos/WORKFLOW-CATALOG.md): delivery paths and the standard workflow catalog.
- [docs/anvilos/AGENT-REGISTRY.md](docs/anvilos/AGENT-REGISTRY.md): specialist agents and tool boundaries.
- [docs/anvilos/WORKFLOW-STATE.md](docs/anvilos/WORKFLOW-STATE.md): checkpoints and recovery.
- [docs/anvilos/SECURITY-MODEL.md](docs/anvilos/SECURITY-MODEL.md): approvals, permissions and threat boundaries.
- [docs/anvilos/SOURCE-ANALYSIS.md](docs/anvilos/SOURCE-ANALYSIS.md): source-derived findings from the three supplied archives.
- [docs/anvilos/INSTALLATION.md](docs/anvilos/INSTALLATION.md): installation and upgrade details.
- [docs/anvilos/DOCS-MAINTENANCE.md](docs/anvilos/DOCS-MAINTENANCE.md): which documents to update for each kind of change.
- [docs/anvilos/workflows/](docs/anvilos/workflows/): portable workflow playbooks and fallbacks.

## License

MIT. See `LICENSE`. Reference repositories are listed in `docs/anvilos/SOURCE-ANALYSIS.md`; Anvilos's implementation is independently authored and does not copy their source files.
