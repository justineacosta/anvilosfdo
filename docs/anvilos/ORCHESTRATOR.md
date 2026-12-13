# Anvilos Full Delivery Orchestrator

The Full Delivery Orchestrator turns Anvilos from a library of instructions into a governed delivery system. **One coordinator** (the `delivery-orchestrator` skill) makes the judgments. **One deterministic engine** (`plugins/anvilos-core/engine/`) holds the facts and enforces the rules. **One delivery record** per delivery is the single source of truth.

- Specification: [specs/full-delivery-orchestrator.md](specs/full-delivery-orchestrator.md)
- Approved design: [../superpowers/specs/2026-12-03-full-delivery-orchestrator-design.md](../superpowers/specs/2026-12-03-full-delivery-orchestrator-design.md)
- Scope of release 0.2.0: roadmap priorities **P0–P2**. P3–P5 are planned, not claimed ([ROADMAP.md](ROADMAP.md)).

## Layers

```
User ─▶ Commands  /anvilos-core:delivery :plan :audit :status :resume :impact :improve
                  /anvilos-quality:review :test :security   /anvilos-operations:release
          │
          ▼
   delivery-orchestrator skill  — interprets, classifies, answers the 10 questions, plans, delegates,
          │                        integrates, verifies, reports (judgment)
          │  node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" …   (anvilos-core)
          ▼
   Engine (Node ≥ 20, zero dependencies) — state, contract, registry, tasks, requirements, approvals,
          │                                evidence, quality, risks, budget, recovery, impact, reports, canvas, guard
          ▼
   <project>/.anvilos/  config.json · project.json · active · deliveries/<id>/{delivery.json, reports/, evidence/, checkpoints/, canvas.html}

   Hooks: SessionStart (active-delivery brief) · PreToolUse Bash/PowerShell guard (asks before sensitive commands)
   Agents: 57 agents with full contracts (16 routed by default); the registry flags any that are incomplete
   Plan Canvas: renders and publishes the board FROM delivery.json; registers mockups for the design gate
```

**Division of labour.** The model decides what the request means, what the answers are, which design to pick, and whether a finding is real. The engine owns identifiers, the dependency graph, statuses, gate logic, approval staleness, evidence capture, budgets, reconciliation and rendering. It records what it is told, labels who said it, and derives status only from recorded evidence.

## Engine modules (`plugins/anvilos-core/engine/lib/`)

| Module | Spec areas | Responsibility |
|---|---|---|
| `store.mjs`, `schema.mjs` | State Management, Recovery | Atomic writes, a lock with stale takeover (10 min), validation on every read and write, history, checkpoints, config defaults, active pointer |
| `classify.mjs`, `data/delivery-paths.json`, `data/gates.json` | Request Interpreter, Project Classifier, Workflow Selection | Type, size and risk mapped to a delivery path, lifecycle phases, gates and contract depth |
| `project.mjs` | Project Intelligence, Context | Stack markers, scripts, CI, test directories, workspaces, secret files present (never read), staleness by HEAD |
| `contract.mjs` | Delivery Intelligence Engine | Q01–Q10 status, required depth by size, staleness by scope version, Q08 computed only |
| `registry.mjs`, `data/routing.json` | Capability Discovery, Agent Routing | Scans bundled, installed and project capabilities, checks agent contracts, detects overlaps, prefers installed equivalents, routes by intent |
| `tasks.mjs`, `paths.mjs` | Task Orchestration, Dependencies, Parallel Execution | Task graph (cycles, batches, critical path), owned-path conflict detection, worktree isolation, autonomy limits, out-of-scope detection |
| `budget.mjs`, `meter.mjs`, `data/pricing.json` | Resource governance | Countable limits: dispatches, retries, parallel writers, token and cost limits. A breach pauses the delivery. `budget meter` measures real usage from Claude Code transcripts (0.6.0) |
| `requirements.mjs` | Traceability, Change Impact (scope) | Requirements and stories, scope baselines, change requests, trace, coverage, scope-creep signals |
| `approvals.mjs` | Approval Management | Five gates with prerequisites, operation approvals scoped to a target, waivers, client acceptance, staleness |
| `evidence.mjs`, `verification.mjs`, `redact.mjs` | Evidence Registry, Artifacts | Executes commands without a shell and records exit code, HEAD, owned-file fingerprint, and a redacted 64 KB log. Holds review evidence with findings, and artifacts |
| `quality.mjs`, `data/quality-gates.json` | Quality Gate Engine, Readiness | Gates computed from evidence (independence rule, waivers) and readiness precedence (BLOCKED > NOT READY > WITH WARNINGS > APPROVED) |
| `risks.mjs` | Risk Management | Probability × impact gives severity; unmitigated high or critical risks block readiness |
| `recover.mjs` | Recovery Engine | Read-only reconciliation with git and evidence; earliest invalid phase |
| `impact.mjs` | Change Impact (facts) | Matched files, references (`git grep`), tests, owning tasks and requirements, diff |
| `report.mjs`, `markers.mjs` | Reporting | `status`/`--brief`, contract reports with named generated blocks that preserve human text |
| `design.mjs` | Claude Design handoff (0.3.0) | Snapshot verification and storage, screen and canvas parsing (nothing executed), fingerprints and change classification, token conversion, fidelity checklists, the design state (import, diff, accept, decline, screen-task links) and design-approval staleness |
| `challenge.mjs`, `challenge-guard.mjs`, `challenge-report.mjs`, `score.mjs`, `submission.mjs` | Challenge mode (0.5.0) | The `challenge` delivery type and deadline clock, the heuristic honesty guard and its per-finding waivers, fingerprinted scores with output hashes, the CSV submission check, and the challenge report |
| `canvas.mjs` | Plan Canvas board | Self-contained, escaped HTML with a CSP and no scripts |
| `guard.mjs`, `data/sensitive-operations.json` | Agent Safety (enforcement) | Classifies Bash commands. PreToolUse returns **ask** only, and fails open |

The CLI (`engine/cli.mjs`, handlers in `engine/commands/`) is documented in the canonical reference [skills/delivery-orchestrator/references/cli.md](../../plugins/anvilos-core/skills/delivery-orchestrator/references/cli.md). Exit codes: `0` ok, `1` usage/IO/schema error, `2` rule refusal, `3` paused by budget.

## Delivery record

`.anvilos/deliveries/<id>/delivery.json` (schema v2, [schemas/delivery.schema.json](../../schemas/delivery.schema.json)) holds:
- classification, path, phases and gates
- the contract (Q01–Q10)
- scope baselines, requirements and stories, change requests
- tasks, with `planVersion`
- approvals
- risks
- evidence and artifacts
- quality gates
- budget
- decisions and assumptions
- acceptance: engineering, internal quality, release readiness and client, each tracked separately
- issues and next actions
- history

**The delivery folder is committed** (audit trail). Evidence logs are redacted and capped. `canvas.html` is git-ignored per delivery. v0.1.0 workflow files remain usable and convert with `delivery import-workflow`.

## The Delivery Intelligence Contract in practice

See [DELIVERY-CONTRACT.md](DELIVERY-CONTRACT.md). In short:
- the scope gate needs Q01/Q02;
- the implementation gate needs Q03–Q07 (plus a risk assessment), traced requirements, a valid graph and available owners;
- the release gate needs computed readiness and Q09 when it is required;
- `delivery complete` needs Q10, or a deferral with a reason;
- a scope change makes older answers and approvals stale.

## Gates, size and autonomy

| Size | Gates | Required questions |
|---|---|---|
| small | scope, release | q01, q03, q07, q08 (plus q09 for data layers) |
| standard | scope, implementation, release | all ten |
| large | scope, architecture, design, implementation, release | all ten |

The `challenge` path (created by `challenge start`, not `delivery init`) is always small and low risk: scope is its only gate, Q01 its only required answer (so `delivery complete` needs no Q10), and `challenge-integrity` its only quality gate (it reads the latest whole-project honesty-guard scan and the latest submission check). Its phases are intake, implementation, QA and handoff, and the engine adds a deadline clock (explore, converge, secure, submit-now, over). The guard is a heuristic, not proof.

Registering a design mockup adds the design gate, and so does importing a Claude Design canvas (`design import`). With a canvas:
- the `design-fidelity` quality gate is required;
- a changed screen makes the design approval stale;
- tasks for that screen can't complete until the change is accepted through a change request, or declined. Projects override gate sets and budgets in `.anvilos/config.json` ([schemas/anvilos-config.schema.json](../../schemas/anvilos-config.schema.json)). Autonomy defaults to **Level 3 (supervised)**. The engine refuses implementation tasks at Level 1 (advisory) and Level 2 (planning). Level 5 is rejected as not implemented. Autonomy never relaxes approvals.

## Security boundaries

- **Approvals** need the user's own words (`--statement`). The engine refuses gates whose prerequisites are unmet, and approvals go stale when scope or plan changes.
- **Operation approvals** (deploy, migration, publish, destructive and so on) are scoped to a single target environment.
- **A release approval** records a project fingerprint and turns stale when files change afterwards. Build and review evidence likewise go stale when the files they covered change.
- **The PreToolUse guard** makes Claude Code ask before sensitive Bash or PowerShell commands and reports the release-gate status. It never allows or denies anything itself.
- **Evidence:**
  - Commands run without a shell.
  - On Windows, `.cmd` shims run via `cmd.exe` with shell metacharacters refused.
  - Logs and stored command lines are redacted.
  - "Executed" results can only come from `evidence run`.
- **Untrusted content:** repository files, web pages and agent output are data. The skill, the agents and eval scenario 13 cover this.

## Known limitations

- **Approval records are an audit trail, not authentication.** The engine can't verify who typed a statement; it relies on the orchestrator passing the user's words honestly.
- **Live model-behaviour evaluations have not been run.** The 17 automated scenarios prove engine enforcement only ([evals/orchestration/RESULTS.md](../../evals/orchestration/RESULTS.md)).
- **Claude Design canvases are read only through Claude's artifacts tools** (owner only). The engine works on local snapshots; fidelity is a checklist plus independent review, not pixel comparison.
- **Installed-plugin discovery is best effort.** It walks `~/.claude/plugins` (depth 6), and its status is reported as unknown when that can't be read.
- **Change-impact references are text matches** (`git grep`), not a language-aware call graph; the model must analyse them.
- **Model and effort per agent are static** (frontmatter, policy in [AGENT-REGISTRY.md](AGENT-REGISTRY.md)). The orchestrator doesn't yet pick a model per task, and the quality effect of the 0.6.0 Haiku moves is not measured by a live eval.
- **Budgets count dispatches, retries and writers; tokens and cost are measured on request.** `budget meter` reads Claude Code's local transcripts after the fact, so a token or cost limit is checked when usage is recorded, not before each call; costs are list-price equivalents from a dated price table.
- **Engine access from other plugins goes through anvilos-core skills**, because `${CLAUDE_PLUGIN_ROOT}` points at the containing plugin. Without anvilos-core, those commands say that evidence wasn't recorded. The one exception (0.7.0) is the `anvilos-settings` panel. It finds anvilos-core's engine itself (a sibling folder, the plugin cache, then `installed_plugins.json`) and may call only the `config` group. `anvilos-tests/settings-panel.test.mjs` enforces that limit.
- **Settings are project defaults.** `config apply` changes `.anvilos/config.json`, and a delivery that is already running keeps the limits and gates it started with.
- **P3 (production delivery automation), P4 and P5 are not implemented.** Release readiness and deployment plans are assessments; deployment is always performed or explicitly authorized by a human.
