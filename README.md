# Anvilos

[![CI](https://github.com/justineacosta/anvilosfdo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/justineacosta/anvilosfdo/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/version-0.6.0-0b4f8a)](https://github.com/justineacosta/anvilosfdo/releases/tag/v0.6.0)
[![License: MIT](https://img.shields.io/badge/license-MIT-0b4f8a)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A520-0b4f8a)](package.json)
[![Claude Code plugins](https://img.shields.io/badge/Claude%20Code-plugins-c1121f)](https://claude.com/claude-code)

**Anvilos is a set of Claude Code plugins that turns Claude into a governed software delivery team.** You describe the work in one command. Anvilos then:
- plans it and hands each task to a specialist agent;
- proves the work with tests and reviews that actually ran;
- stops for your approval at each gate.

It never deploys on its own.

- **Usage guide:** [docs/anvilos/USAGE-GUIDE.md](docs/anvilos/USAGE-GUIDE.md), also available as a [web page](https://claude.ai/artifact/TzbxpFbFyRs3cZDxGQuVFZ). It covers setup, a verified walkthrough, and an example for every command, workflow and plugin.
- **Detailed overview:** [ANVILOS.md](ANVILOS.md)
- **Architecture:** [docs/anvilos/ORCHESTRATOR.md](docs/anvilos/ORCHESTRATOR.md)

## Quick start

You need:
- [Claude Code](https://claude.com/claude-code) 2.1 or newer;
- Node.js 20 or newer;
- Git;
- Python 3.10 or newer, only for the SEO helper scripts.

```bash
# 1. Get Anvilos and check it
git clone https://github.com/justineacosta/anvilosfdo.git
cd anvilosfdo
npm run validate          # prints "Anvilos structural validation: PASS"

# 2. From your application's folder, preview, then install the plugins
cd /path/to/your-app
node /path/to/anvilosfdo/scripts/anvilos.mjs install --scope project --plugins all
node /path/to/anvilosfdo/scripts/anvilos.mjs install --scope project --plugins all --apply
```

Then, in Claude Code:

```text
/reload-plugins
/anvilos-core:delivery Fix the order total when a discount is applied
```

- **Pin a version:** clone a release tag instead of `main`, for example `git clone --branch v0.6.0 https://github.com/justineacosta/anvilosfdo.git`. Releases and their notes are on the [releases page](https://github.com/justineacosta/anvilosfdo/releases); the full history is in the [CHANGELOG](docs/anvilos/CHANGELOG.md).
- **Check the install:** run `claude plugin list`. Each `anvilos-*@anvilos` plugin should show as enabled at version 0.6.0.
- **Scopes:** `--scope project` is shared through `.claude/settings.json`, `--scope local` is just you, and `--scope user` covers all your projects.
- **Fewer plugins:** use `--plugins anvilos-core,anvilos-quality` to install a subset. `anvilos-core` is required.

**You can also just say it.** Once the plugins are installed, typing "use anvilos" (or "anvilos help") loads the Anvilos router:
- if a delivery is in progress, it offers to resume it;
- if not, it shows the command menu.

"Use anvilos to add CSV export" goes straight into a governed delivery, the same as `/anvilos-core:delivery`. Slash commands are the most predictable route; plain words depend on Claude matching the router skill.

Other ways to install, updating and uninstalling: [usage guide §2](docs/anvilos/USAGE-GUIDE.md#2-install-and-set-up).

## A delivery in 60 seconds

You type one command; Claude asks a confirm-the-details question, then works through the delivery and stops at each gate (a condensed conversation):

```text
You:    /anvilos-core:delivery Fix the order total when a discount is applied
Claude: Classified as bug-fix · small · low risk. Here is the scope: …  Approve?
You:    Yes, approve that scope
Claude: Reproduced the bug (npm test failed, logged as EV-002). Fixed src/total.js.
        npm test passes (EV-003). Code and security reviews approved.
        Release readiness: APPROVED. Approve the release?
You:    Ship the fix
Claude: Release approved. Deployment is a separate step you run or authorize.
```

Each step above is a rule the engine enforces, not a promise. This output is from the real run in the [verified walkthrough](docs/anvilos/USAGE-GUIDE.md#5-verified-walkthrough-a-complete-bug-fix-delivery):

```text
$ anvilos approve scope --statement "Yes, approve that scope"
Anvilos: cannot approve scope: contract q01 is not answered (or is stale)      ← refused until the brief exists

$ anvilos task complete T-001
Anvilos: task T-001 cannot complete without passing, current evidence: failed: npm test (EV-002). …

$ anvilos quality readiness
Release readiness: APPROVED
Production deployment still requires explicit approval (`approve release` and `approve --op deploy --target production`).
```

At any time, `/anvilos-core:status` shows where a delivery stands. After an interruption, `/anvilos-core:resume` compares the record with the repository and continues.

## What's inside

8 plugins with 87 skills, 57 specialist agents, all with full contracts (16 routed by default), 24 slash commands, 13 dynamic workflows, 24 playbooks, 9 templates and 11 integration guides. Every one is listed, with an example, in the [usage guide](docs/anvilos/USAGE-GUIDE.md).

| Plugin | What it covers |
|---|---|
| `anvilos-core` | The delivery orchestrator and engine, discovery, planning, TDD, debugging, recovery, status, debt |
| `anvilos-engineering` | Requirements, architecture, design systems, Plan Canvas, database, APIs, frontend, backend, full-stack wiring |
| `anvilos-quality` | Testing, code review, security and threat modeling, performance, accessibility, privacy, supply chain |
| `anvilos-operations` | Deployment and release, CI/CD, migrations, observability, incidents, maintenance |
| `anvilos-integrations` | MCP, GitHub, Vercel, Supabase, browser automation, webhooks, third-party APIs |
| `anvilos-seo` | Technical and content SEO, schema, sitemaps, local and international SEO, GEO, analytics |
| `anvilos-domain-packs` | Optional e-commerce, CRM/CMS, AI agents, mobile, data, growth, games, multi-tenant SaaS |
| `anvilos-settings` | A settings panel beside the chat: presets, autonomy, gates, budgets and which plugins are on, previewed before saving |

**From Claude Design to code.** `/anvilos-engineering:design-handoff <canvas link>` takes a Claude Design canvas into a governed delivery:
- a verified snapshot of the canvas;
- a screen inventory, and tokens converted to your theme format;
- a component map you review;
- the data each screen needs;
- one task per screen;
- the design gate;
- an independent side-by-side fidelity review before release.

`/anvilos-engineering:design-handoff check` compares the canvas again later. A changed screen makes the design approval stale and goes through a change request. See the [usage guide recipe](docs/anvilos/USAGE-GUIDE.md#9-recipes).

**How a delivery runs:**
1. **Intake.** Claude classifies the work (type, size, risk, layers), which picks one of 13 lifecycle paths.
2. **Plan.** Claude records requirements, tasks with owned paths, and risks.
3. **Build.** Claude delegates each task to a specialist agent.
4. **Evidence.** The engine runs the verification commands and records redacted logs, then collects independent reviews.
5. **Readiness.** The engine computes release readiness from that evidence.
6. **Handoff.** You get reports, a board and a retrospective.

The deterministic engine (`plugins/anvilos-core/engine/cli.mjs`, no dependencies) is the only thing that writes the delivery record, `.anvilos/deliveries/<id>/delivery.json`.

## Safety model

- **Approvals are yours.** Claude records gate approvals only from your own words, and it never invents or infers them.
- **"Done" means proven.** A task completes only with passing evidence on the current files. A review counts only if it comes from someone other than the task owner. If the files change, the evidence goes stale and must be redone.
- **No unattended deploys.** Production deployment, client acceptance, destructive migrations, credential changes and data deletion each need a separate, explicit approval.
- **The guard asks first.** A hook makes Claude Code ask you before sensitive shell commands: deploys, publishes, migrations, force-pushes, destructive deletes, and reading `.env` files. It never approves on its own.
- **Your configuration stays yours.** Anvilos never overwrites an existing `CLAUDE.md`, settings, hooks, MCP configuration or plugin registration.
- **Secrets stay out.** `.env` files are never read, and logs are redacted before they are stored.

For details, see [docs/anvilos/SECURITY-MODEL.md](docs/anvilos/SECURITY-MODEL.md) and the [known limitations](docs/anvilos/USAGE-GUIDE.md#11-known-limitations).

## Development

```bash
npm run validate                         # structural validation of plugins, skills, agents, commands, workflows, engine data
npm test                                 # engine, CLI and hook tests (Node) + SEO helper tests (Python)
npm run evals                            # orchestration evaluation scenarios
claude plugin validate plugins/<name>    # native Claude Code validation, per plugin
```

The same checks run in **CI** ([.github/workflows/ci.yml](.github/workflows/ci.yml)) on every pull request and every push to main:
- validate, tests and evals on Linux with Node 20 and 24 (Python included);
- native `claude plugin validate` for all 7 plugins.

- **Repository rules:** [CLAUDE.md](CLAUDE.md) and [docs/anvilos/CONTRIBUTING.md](docs/anvilos/CONTRIBUTING.md).
- **Documentation upkeep:** update the docs in the same branch as the change, using [docs/anvilos/DOCS-MAINTENANCE.md](docs/anvilos/DOCS-MAINTENANCE.md). `npm run docs:catalog` and `npm run docs:page` regenerate the usage guide's catalog and its web page.
- **History:** [docs/anvilos/CHANGELOG.md](docs/anvilos/CHANGELOG.md).
- **Latest verification results:** [docs/anvilos/VALIDATION-REPORT.md](docs/anvilos/VALIDATION-REPORT.md).

## License

[MIT](LICENSE) © Justine Acosta
