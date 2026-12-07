# Anvilos Full Delivery Orchestrator: Ecosystem Audit and Architecture Blueprint

- **Status:** Approved by owner 2026-12-03 (Spec §1.3 / §42 Step 4)
- **Date:** 2026-12-03
- **Source spec:** `ANVILOS — FULL DELIVERY ORCHESTRATOR.md`. It moves to `docs/anvilos/specs/full-delivery-orchestrator.md` during import.
- **Baseline:** Anvilos v0.1.0 (`~/Downloads/anvilos-project-root`, zip sha256 `ea765437…8c8c`)
- **Target release:** Anvilos 0.2.0, covering roadmap priorities P0, P1 and P2

---

## 1. Intent and why

Anvilos v0.1.0 already provides a lot: 7 Claude Code plugins with 95 skills, 57 agents, 18 commands and 13 workflow modules. Almost all of it is instructions. Nothing enforces scope, approvals, quality gates or evidence, and nothing keeps a delivery's state beyond a list of phases. The Full Delivery Orchestrator adds the missing control layer: one coordinator that understands the request, works through the ten Delivery Intelligence questions, plans and delegates through existing capabilities, keeps one authoritative delivery record, and blocks work that hasn't been verified from being marked done.

The orchestrator will be used for:
- the owner's own projects,
- client work, where scope baselines, approval history and client acceptance matter,
- publication as a product others install, and
- experimentation.

The quality bar is **product-grade**: self-contained, documented, tested, and installable by others.

## 2. Goals, non-goals, anti-goals

**Goals (this release):**
1. P0 Foundation: core orchestrator, project intelligence, Delivery Intelligence Contract, capability discovery, agent routing, workflow selection, task management, persistent state, context management, permission governance, approval management.
2. P1 Delivery execution: product discovery and requirements wiring, requirement traceability, architecture coordination, Plan Canvas integration, change impact analysis, agent collaboration, parallel-execution safeguards, integration management, implementation workflows.
3. P2 Quality and governance: testing orchestration, independent review, security review, quality gates, evidence registry, risk management, debugging and remediation routing, delivery reporting.
4. The 14 orchestration evaluation scenarios (§38): deterministic automated tests plus a documented live-run script for each.
5. Honest documentation: an audit, architecture, CLI reference, known limitations, and a validation report with real results.

**Non-goals (stay on the roadmap, not claimed):** P3 production delivery (environment management, CI/CD coordination, monitoring, incident and DR automation), P4 advanced intelligence (model routing, real token and cost tracking, agent evaluation history, continuous learning, autonomy level 5), and P5 enterprise features. Their documents and skills stay as they are. The roadmap records them as future work.

**Anti-goals (count as failure even if everything technically works):**
- A second source of truth: Plan Canvas, workflow v1 files or reports disagreeing with `delivery.json`.
- The orchestrator claiming that a test passed, an approval was given, or a phase is complete without a recorded evidence item.
- Any automatic production, destructive, credential or external-write action. The guard hook may never *allow* anything; it can only escalate to a prompt.
- Breaking existing v0.1.0 users: their commands, `.anvilos/state/workflows/` files and plugin names must keep working.
- Ceremony for small tasks. A one-line bug fix must not produce ten reports.
- New runtime dependencies (npm or pip).

## 3. Constraints

- Node.js ≥ 20, standard library only. Windows, macOS and Linux paths. `shell:false` for every spawned process.
- Claude Code 2.1.x plugin conventions. Plugins are copied into a plugin cache when installed, so **anything a plugin needs at runtime must live inside that plugin's directory**. The repo-root `scripts/` folder does not ship with plugins. (This is an audit finding: the v0.1.0 `status` command calls `node scripts/anvilos.mjs`, which does not exist in an installed target project.)
- Agent frontmatter must stay within keys that `claude plugin validate` accepts, so contract data lives in the agent's markdown body.
- The existing safety defaults stay: install is a dry run unless confirmed, there is no auto-installation of MCP servers, and hooks are bounded and network-free.

## 4. Existing ecosystem audit (spec §1.1–1.2)

### 4.1 What exists

| Area | v0.1.0 reality | Evidence |
|---|---|---|
| Packaging | Local marketplace (`.claude-plugin/marketplace.json`) with 7 plugins, all `strict` | `claude plugin validate` passes for all 7 (run 2026-12-03, Claude Code 2.1.332) |
| Skills | 95 SKILL.md files. Most share one templated skeleton (Purpose / Inputs / Procedure / Shared contract), and only the "Procedure" section differs | Read `anvilos`, `delivery-orchestrator`, `plan-canvas`, `workflow-resume` |
| Agents | 57 agents. They share one boilerplate body; only "Mission" and "Domain guardrails" differ. Tools are declared in frontmatter. No inputs, outputs, handoff or completion fields | `delivery-lead.md`, `code-reviewer.md` |
| Commands | 18 one-paragraph commands that delegate to skills | `core/commands/*.md` |
| Workflows | 13 native workflow modules, each ~24 lines that run 2–4 analysis agents in `parallel()` and return. 23 Markdown playbooks | `feature-delivery.js` |
| Hooks | SessionStart (git branch, dirty state, project markers) and SubagentStart (context only) | `hooks.json`, `session-start.mjs` |
| CLI | `scripts/anvilos.mjs` (148 lines): status, validate, inventory, workflow init/show/checkpoint/resume, debt, install (dry run by default) | read in full |
| State | `.anvilos/state/workflows/<id>.json`, schema v1: phases, decisions, assumptions, blockers, artifacts, history. Only the `design`, `plan` and `release` phases are approval gates | `workflow-state.schema.json` |
| Plan Canvas | A skill that produces annotatable HTML design mockups. It has no connection to delivery state | `plan-canvas/SKILL.md`, `commands/canvas.md` |
| Tests | 6 node tests and 10 Python tests, all passing. The structural validator passes | run on a scratch copy, 2026-12-03 |
| Docs | Architecture, security model, output contracts, workflow catalog and state docs, an honest validation report, a roadmap | `docs/anvilos/*` |

### 4.2 Capability classification (summary)

The full per-component inventory (name, purpose, location, inputs and outputs, status, limitations) is generated into `docs/anvilos/CAPABILITY-AUDIT.md` by the new registry (§8.4), plus hand-written classifications. The table below summarizes it.

| Classification | Components |
|---|---|
| Existing and reusable | Marketplace and plugin packaging; the structural validator; the install dry run; the debt ledger; project inventory; the legacy-state migration; the security model; output contracts; templates; the SEO plugin and scripts; most specialist skills as procedural knowledge |
| Needs improvement | `delivery-orchestrator` skill (it states good rules but enforces none); the `anvilos` router (its routing matrix is prose); `workflow-resume`, `anvilos-status` and `plan-canvas` skills; the 15–16 routed agents (boilerplate, no contracts); `status`, `resume`, `plan`, `audit` and `delivery` commands; the SessionStart hook |
| Partially implemented | Workflow state (phases only); approval gates (a free `--approval approved` flag that is never invalidated); native workflows (analysis fan-out only); evals (`skill-activation.json` holds cases but no runner) |
| Missing | Delivery Intelligence Contract; capability registry; task/DAG engine; requirement traceability; scope baselines and change requests; risk register; evidence registry; quality gate engine; release-readiness computation; budgets; recovery reconciliation; delivery board; guard hook; `impact` and `improve` commands; `schemas/anvilos-config.schema.json` (it is referenced by `config/anvilos.example.json` but absent) |
| Redundant | `anvilos-core` skills `brainstorming`, `test-driven-development`, `systematic-debugging`, `writing-plans`, `executing-plans`, `subagent-driven-development`, `worktree-management` and `finishing-a-development-branch` overlap with superpowers. **Decision: keep them, and route to the installed superpowers equivalent when the registry finds one.** `incident-response` vs `incident-triage` playbooks; `release` vs `release-readiness`; `seo-audit` vs `seo-site-audit` |
| Conflicting / broken | The `ANVILOS-PACKAGE-REFERENCE.json` test script points at `tests/`, but the folder is `anvilos-tests/`. Plugin commands reference the repo-root CLI path, which does not exist after install. There are two LICENSE files with different holders (repo: Justine Acosta; `docs/anvilos/LICENSE`: Anvilos Contributors) |
| Deprecated | ForgeOS names (migration script retained) |
| Unsupported / unverified | Native workflow modules run only when the Workflow tool is available and the user opts in; skill-activation evals have no automated runner |

## 5. Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| **A. Deterministic Node engine inside `anvilos-core`, driven by upgraded skills, agents, commands and hooks** | Enforceable (gates, state and evidence are code with tests); zero dependencies; cross-platform; reuses the v0.1.0 CLI style. Costs more code to build | **Chosen by the owner** |
| B. Markdown-only (skills, agents, templates) | Fast and native, but nothing enforces gates, state or evidence, which is the core weakness the audit found | Rejected |
| C. TypeScript package with a build step | Typed, but adds a toolchain and dependencies the project doesn't have, and plugins would have to ship built output | Rejected |

Other decisions the owner made: import v0.1.0 into this repo as the baseline; P0–P2 scope; product-grade quality; upgrade existing commands and add only `impact` and `improve`; keep duplicate methodology skills and prefer installed equivalents; per-delivery state folders, committed to git; a locally rendered board that is published as a Claude artifact when the connector is available; mockups registered as artifacts with Gate 3 recorded; SessionStart and PreToolUse hooks; deterministic evals plus live-run scripts; a registry for all agents with ~15 rewritten; a feature branch with one commit per task; gates scaled by delivery size with autonomy Level 3 as the default; countable budgets; the spec moved to `docs/anvilos/specs/`.

## 6. Proposed architecture

### 6.1 Layers

```
User ─▶ Commands (/anvilos-core:delivery, :plan, :audit, :status, :resume, :impact, :improve,
         /anvilos-quality:review, :test, :security, /anvilos-operations:release)
          │
          ▼
   delivery-orchestrator skill  ◀── the decision-maker (model): interprets, classifies,
          │                          answers the 10 questions, plans, delegates, integrates
          │ calls (Bash, deterministic)
          ▼
   anvilos-core/engine (Node CLI "anvilos-engine")  ◀── the authority on state & rules:
     store · contract · classify · registry · tasks · requirements · approvals ·
     quality · evidence · risks · budget · recover · impact · report · canvas · guard
          │ reads/writes
          ▼
   <target project>/.anvilos/  ── config.json · project.json · active ·
                                  deliveries/<id>/{delivery.json, reports/, evidence/, checkpoints/, canvas.html}
          ▲
   Hooks: SessionStart (active delivery summary) · PreToolUse Bash guard (escalate sensitive ops)
   Agents: bounded workers with contracts; return structured results the orchestrator records
   Specialist skills / playbooks / native workflows: reused as-is, selected via registry + routing table
   Plan Canvas: renders and publishes the board FROM delivery.json; registers mockups as artifacts
```

**Division of labour:** the model makes judgments (what the request means, what the answers to the ten questions are, which design to use, whether a review finding is real). The engine owns facts and rules: identifiers, the dependency graph, statuses, gate logic, approvals and their invalidation, evidence capture, budgets, reconciliation, and rendering. The engine never claims anything on the model's behalf. It records what it is told, labels who said it, and computes derived status only from recorded evidence.

### 6.2 Module responsibilities (spec §2.2 mapping)

All modules live in `plugins/anvilos-core/engine/lib/`. `engine/cli.mjs` dispatches subcommands.

| Module | Spec modules covered | Responsibility | Key interface |
|---|---|---|---|
| `store.mjs` | State Management, Recovery (checkpoints) | Locate `.anvilos/`; atomic write (temp file + rename); a lock file holding the pid and a timestamp, with a stale-lock timeout; schema validation on every read and write; append-only `history`; `checkpoint` snapshots | `load(id)`, `save(state, event)`, `checkpoint(id, label)` |
| `schema.mjs` | — | Delivery schema v2 and config schema, with a hand-written validator (no ajv). JSON Schema files are published in `schemas/` for documentation and editors | `validateDelivery(obj)`, `validateConfig(obj)` |
| `classify.mjs` | Request Interpreter, Project Classifier, Workflow Selection | Validate the classification the model supplies (type, size, risk, greenfield/brownfield, layers). Derive the delivery path (phases), the required gates and the contract depth from `data/delivery-paths.json` | `classify(input) → {path, phases, gates, contractDepth}` |
| `project.mjs` | Project Intelligence Engine, Context Management | Extends `project-inventory`: stack markers, package scripts (test, build, lint), CI files, test folders, monorepo workspaces, git HEAD. Writes `.anvilos/project.json` (the knowledge map) with an `observedAt` and a `gitHead`, marked stale when HEAD moves | `discover(cwd)`, `knowledge()` |
| `contract.mjs` | Delivery Intelligence Engine | The ten questions as data. Per-question status (`unanswered`, `draft`, `answered`, `stale`, `n/a` with a reason), each linked to a report path and evidence IDs. Required depth by size. Answers go stale when the scope baseline version changes | `contractStatus(state)`, `answer(q, reportPath, status)` |
| `registry.mjs` | Capability Discovery, Agent Routing, Agent Integration | Scan this marketplace's plugins, installed plugins (`~/.claude/plugins` when readable), and project `.claude/{agents,skills,commands}`. Parse frontmatter. Check agent contract sections. Detect overlaps and apply preference rules. Rank candidates for an intent using `data/routing.json` filtered by availability | `scan()`, `route(intent) → ranked[]` |
| `tasks.mjs` | Task Orchestration, Dependency Management, Parallel Execution Coordinator | Task CRUD with the spec §05 fields. DAG validation (cycles, missing dependencies). `ready` tasks, topological batches, critical path. **File-ownership conflict detection** between concurrently active tasks: starting a task whose owned paths overlap an active task's is refused unless both are isolated in a worktree. Status transitions are enforced | `add`, `start`, `submit`, `complete`, `next`, `plan` |
| `requirements.mjs` | Requirement Traceability, Change Impact (scope part) | Requirements, stories, scope baselines (versioned snapshots taken at Gate 1 approval), change requests. Trace links: requirement → story → task → files → evidence → release. Coverage report and scope-creep detection | `addReq`, `baseline`, `changeRequest`, `trace`, `coverage` |
| `approvals.mjs` | Approval Management | Gate catalogue (Scope, Architecture, Design, Implementation-readiness, Release) and the sensitive-operation approvals. An approval record holds the gate, decision, scope version, the user's quoted words, the time and the recorder. Approvals go **stale automatically** when the scope baseline or plan changes afterwards | `approve`, `reject`, `gateStatus` |
| `evidence.mjs` | Evidence Registry, Artifact Management | `evidence run -- <argv…>` actually executes the command (`shell:false`, timeout) and stores the exit code, duration, git HEAD and a redacted, size-capped log. Manual or review evidence is labelled with its producer. Artifacts carry the spec §32 fields | `run`, `record`, `addArtifact` |
| `quality.mjs` | Quality Gate Engine, Reporting (readiness) | Gate rules evaluated only from evidence. Statuses: PASS, PASS WITH WARNINGS, BLOCKED, FAILED, NOT APPLICABLE. **Independence rule:** review evidence must come from a producer other than the task owner. A task can't reach `done` without its verification evidence. Release readiness: APPROVED, APPROVED WITH WARNINGS, BLOCKED, NOT READY | `evaluate(gate)`, `readiness()` |
| `risks.mjs` | Risk Management | Risk register: probability × impact gives severity, plus owner, mitigation, contingency, status and `reassessedAt`. Open critical or high risks without mitigation block readiness | `addRisk`, `updateRisk`, `riskSummary` |
| `budget.mjs` | Resource governance (P2 subset) | Countable limits: agent dispatches, retries per task, parallel writers, optional estimated tokens or cost. A breach sets the delivery to `paused` and records an escalation | `dispatch`, `retry`, `checkLimits` |
| `recover.mjs` | Recovery Engine | Implements the §31 protocol: compares the state with the git tree (HEAD, dirty files, files a "done" task owns that changed after its evidence), missing evidence logs, stale approvals and stale contract answers. Outputs a reconciliation report with the earliest invalid point and next actions. **Never re-runs anything** | `reconcile(id)` |
| `impact.mjs` | Change Impact Engine (facts part) | Given paths, globs or symbols: git-tracked references (`git grep`), the importers of changed modules, the tests that touch them, the tasks and requirements owning them, and the `git diff --stat`. The model does the analysis; this gives it reproducible facts | `impact(targets)` |
| `report.mjs` | Reporting Engine | `status` (human-readable and `--json`); generates the skeleton of each contract report from state; the final delivery report; the retrospective skeleton | `status`, `renderReport(kind)` |
| `canvas.mjs` | Plan Canvas board | A self-contained HTML board rendered from `delivery.json`: requirements and coverage, the task DAG by batch, workstreams and owners, gates and approvals, risks, evidence, contract status. All content is escaped, there are no external requests, and a CSP meta tag is set | `render(id) → path` |
| `guard.mjs` | Agent Safety (enforcement part) | Classifies a Bash command as `sensitive` (deploy, publish, migrate against prod, `push --force`, `rm -rf` outside the project, secret files, `npm publish`, `vercel --prod`, `supabase db push`, `terraform apply/destroy`, …) and returns PreToolUse `ask` with a reason that includes the release-gate status. **It can never return `allow`.** Fails open to normal permission prompts on error | `classifyCommand(cmd, state)` |
| `redact.mjs` | Secret protection | Redacts token, key and connection-string patterns and `.env`-style assignments from captured logs and reports | `redact(text)` |

Context Management is split across `project.mjs` (the knowledge map), the SessionStart hook (a minimal active-delivery summary), the skills' progressive-disclosure references, and `report status --brief` (a compact context block the orchestrator loads instead of the whole JSON).

### 6.3 Data model: `delivery.json` (schema v2)

```jsonc
{
  "schemaVersion": 2,
  "deliveryId": "checkout-discounts",            // ^[a-z0-9][a-z0-9._-]{0,79}$
  "projectId": "cartly",                          // from config or folder name
  "title": "…", "request": "…verbatim user request…",
  "classification": { "type": "feature-change", "size": "standard", "risk": "medium",
                      "greenfield": false, "layers": ["frontend","backend","db"] },
  "path": "feature-change",                       // delivery path id (data/delivery-paths.json)
  "autonomy": 3,
  "status": "in_progress",                        // in_progress|paused|blocked|completed|cancelled
  "phase": "05-planning",
  "phases": [{ "id": "00-intake", "status": "completed", "skipReason": null }],
  "contract": { "q01": { "status": "answered", "report": "reports/q01-scope.md",
                          "evidence": ["EV-003"], "scopeVersion": 1, "updatedAt": "…" } /* q01..q10 */ },
  "scope": { "currentVersion": 1, "baselines": [{ "version": 1, "approvedBy": "APR-001",
             "requirements": ["REQ-001"], "outOfScope": ["…"], "at": "…" }] },
  "requirements": [{ "id": "REQ-001", "text": "…", "kind": "functional", "priority": "must",
                     "acceptance": ["…"], "status": "approved", "stories": ["ST-001"] }],
  "changeRequests": [{ "id": "CR-001", "description": "…", "justification": "…", "impact": "…",
                       "risk": "…", "status": "proposed", "approval": null }],
  "tasks": [{ "id": "T-001", "title": "…", "purpose": "…", "description": "…", "inputs": ["…"],
              "dependsOn": [], "owner": "anvilos-engineering:backend-engineer", "kind": "implementation",
              "ownedPaths": ["src/checkout/**"], "isolation": "none|worktree",
              "requirements": ["REQ-001"], "expectedOutput": "…", "acceptance": ["…"],
              "verification": ["npm test -- checkout"], "status": "pending",
              "evidence": [], "retries": 0, "result": null }],
  "approvals": [{ "id": "APR-001", "gate": "scope", "decision": "approved", "scopeVersion": 1,
                  "userStatement": "…quoted confirmation…", "recordedBy": "delivery-orchestrator",
                  "at": "…", "stale": false }],
  "risks": [{ "id": "RISK-001", "title": "…", "category": "data-integrity", "probability": 3,
              "impact": 4, "severity": "high", "owner": "…", "mitigation": "…",
              "contingency": "…", "status": "open", "reassessedAt": "…" }],
  "evidence": [{ "id": "EV-001", "kind": "test", "command": ["npm","test"], "exitCode": 0,
                 "result": "passed", "log": "evidence/EV-001.log", "producedBy": "orchestrator",
                 "gitHead": "abc123", "relatesTo": ["T-001","REQ-001"], "at": "…" }],
  "artifacts": [{ "id": "ART-001", "name": "…", "type": "requirements-spec", "version": 1,
                  "path": "reports/q01-scope.md", "origin": "product-analyst",
                  "requirements": ["REQ-001"], "validation": "unvalidated", "approval": null }],
  "quality": { "gates": { "tests": { "status": "PASS", "evaluatedAt": "…", "basis": ["EV-001"] } } },
  "budget": { "limits": { "agentDispatches": 40, "retriesPerTask": 3, "parallelWriters": 3 },
              "used": { "agentDispatches": 5 } },
  "decisions": [{ "id": "DEC-001", "context": "…", "decision": "…", "alternatives": ["…"],
                  "consequences": "…", "approver": "APR-002|null", "at": "…" }],
  "acceptance": { "engineering": "pending", "internalQuality": "pending",
                  "releaseReadiness": "NOT READY", "client": "pending" },
  "issues": ["…"], "nextActions": ["…"],
  "history": [{ "at": "…", "event": "task.started", "ref": "T-001", "by": "orchestrator" }]
}
```

`.anvilos/config.json` (project, optional) holds the profile, the default autonomy level, gate sets by size, budget defaults, sensitive-operation patterns to add, `projectId`, and the preference rules for capability overlaps. It is validated against `schemas/anvilos-config.schema.json`, which this release creates (fixing the missing reference). `.anvilos/active` holds the active delivery ID.

**Committed vs ignored (owner decision: committed).** `delivery.json`, `reports/`, `checkpoints/` and `evidence/*.log` are committed. Logs are redacted and capped at 64 KB each, with truncation marked (*builder call*). `canvas.html` is regenerated output, and the engine writes a `.gitignore` *inside* `.anvilos/deliveries/<id>/` that ignores only `canvas.html` (*builder call*). The engine never edits the project's root `.gitignore`.

**v1 compatibility:** `workflow init/show/checkpoint/resume` keep working against `.anvilos/state/workflows/`. A new `delivery import-workflow <id>` converts a v1 record into a v2 delivery. It copies the record and leaves the original untouched.

### 6.4 Delivery Intelligence Contract integration (spec §3)

The contract is enforced by the engine, not just described in a skill:

| Q | Report (in `reports/`) | Gets answered in | Engine enforcement |
|---|---|---|---|
| 01 What | `q01-scope.md` (Delivery Scope and Requirements Brief) | Intake / requirements | Gate 1 (Scope) can't be approved while Q01 is unanswered or has no approved requirements |
| 02 Why | `q02-context.md` | Intake | Gate 1 needs Q02 answered or `n/a` with a reason (small size only) |
| 03 Affected | `q03-impact.md` | Discovery | The Implementation-readiness gate needs Q03 answered, and needs `impact` evidence when brownfield |
| 04 Capabilities | `q04-capabilities.md` | Planning | Each task owner must exist in the registry and be available; Q04 is generated from task owners and routing |
| 05 Coordination | `q05-coordination.md` | Planning | DAG valid, no ownership conflicts, batches computed; generated from tasks |
| 06 Risks | `q06-risks.md` | Discovery, then all phases | The risk register exists; standard and large deliveries need at least one assessed risk or a recorded "no material risks" statement |
| 07 Proof | `q07-verification.md` | Planning (strategy), QA (evidence) | Every approved requirement maps to at least one verification entry; the readiness check distinguishes written, executed and passed |
| 08 Release | `q08-readiness.md` | Release | Computed by `quality.readiness()`; never set by hand |
| 09 Recover | `q09-recovery.md` | Planning / release | Required for size large or any data or migration layer; flags destructive migrations as "not assumed reversible" |
| 10 Better | `q10-retrospective.md` | After delivery | A delivery can't move to `completed` until Q10 is answered or explicitly deferred with a reason |

**Proportionality:**
- *Small:* Q01, Q03, Q07 and Q08 required. The others are optional, and their answers can live inline in `delivery.json` as a short `summary` without report files.
- *Standard:* all ten. Q09 can be brief.
- *Large:* all ten as full reports.

Whenever the scope version increments, every answer recorded against an older version becomes `stale`. `contract check` lists unanswered and stale questions, and `status` shows them.

### 6.5 Lifecycle and delivery paths (spec §4, §10)

`data/delivery-paths.json` maps task types to phase sequences from 00–11, with the gates for each size and the playbook or native workflow to reuse. The initial paths are:
- bug-fix
- feature-change (brownfield)
- feature-delivery
- greenfield-product
- refactor
- ui-redesign
- api-development
- database-migration
- security-review
- performance
- dependency-upgrade
- release-preparation
- maintenance

Each path references the existing playbook in `docs/anvilos/workflows/` where there is one, and that playbook remains the human-readable phase contract. Phases that don't apply are recorded as `skipped` with a reason (enforced). The native workflow modules are reused unchanged as optional parallel-analysis accelerators when the Workflow tool is available. The orchestrator records their outputs as evidence produced by the agents that ran.

**Gates by size (owner decision):**

| Size | Gates |
|---|---|
| Small | Scope, Release |
| Standard | Scope, Implementation-readiness, Release |
| Large | Scope, Architecture, Design, Implementation-readiness, Release |

Sensitive operations always require explicit approval regardless of size. The Design gate is added automatically whenever a plan-canvas mockup is registered. Projects can override the gate sets in config.

**Autonomy:** the default is Level 3. The engine enforces Level 1 (it refuses to start any `implementation` task) and Level 2 (it allows planning tasks only). Levels 3 and 4 differ only in how often the skill pauses to check in, never in which approvals are needed. Level 5 is roadmap (P4); the engine rejects `autonomy: 5` with a clear message.

### 6.6 Agent coordination (spec §8)

- **Delegation contract.** The skill gives each agent: objective, context brief (from `report status --brief`), task ID, owned paths, dependencies, constraints, acceptance and verification criteria, allowed tools, approval boundary, and the required result schema.
- **Result contract:** the existing `OUTPUT-CONTRACTS.md` "Agent result" (agent, task, status, summary, files inspected and changed, interface changes, checks run, results, assumptions, blockers, residual risks, next step). The orchestrator records it with `task submit T-001 --result result.json`. That command checks the changed files against owned paths, which catches out-of-scope edits.
- **Independence.** A task's `review` evidence must come from a different agent than its owner. `quality.mjs` enforces this for the code-review and security gates.
- **Parallel safety.** Before a batch starts, the engine checks owned-path overlap. Overlapping writers must use `isolation: worktree` (Claude Code `isolation: "worktree"` on the Agent tool, or the `worktree-management` skill), or else run one after another. Shared contracts (API schemas, migrations, shared types) are modelled as dependency tasks that come first.
- **Agents rewritten with full contracts (16).** Each gets Role, Responsibilities, Scope boundaries, Inputs, Outputs, Skills, Tools, Permissions, Dependencies, Quality expectations, Handoff, Completion criteria, plus a domain method:
  - Core: `delivery-lead`, `workflow-planner`, `codebase-scout`, `plan-reviewer`, `workflow-state-auditor`, `context-curator`
  - Engineering: `product-analyst`, `system-architect`, `backend-engineer`, `frontend-engineer`, `fullstack-wiring-engineer`
  - Quality: `code-reviewer`, `security-reviewer`, `qa-architect`, `test-engineer`
  - Operations: `release-manager`

  The other 41 are registered with their completeness flagged in the registry and the audit.

### 6.7 Capability registry and routing (spec §9, §23 subset)

- **Kinds:** agent, skill, command, workflow (native and playbook), hook, script, template, reference, policy, integration guide.
- **Entry fields:** name, qualified name (`plugin:name`), kind, description, location, trigger (the description), tools, model preference, `contractComplete`, availability (`bundled`, `installed`, `project`, or `unavailable`), and overlaps.
- **Routing:** `data/routing.json` turns today's prose routing matrix into intents with ordered primary and specialist skills and agents. `route(intent)` drops unavailable entries and applies the overlap preference: the installed superpowers equivalent first, then the bundled `anvilos-core` copy. The skill explains why it chose what it chose (the Q04 report).
- **Model routing:** limited to the agents' existing `model:` preferences, surfaced in Q04. Smarter model selection is P4.

### 6.8 Security and permissions (spec §16)

- **Guard hook (PreToolUse, Bash).** Sensitive command patterns trigger `permissionDecision: "ask"`. The reason names the matched rule and the current delivery's release-gate status (for example "Release gate NOT approved for delivery X"). The hook never allows or denies on its own: the user always decides. It has a 3 s timeout, no network access, and fails open to the normal permission prompt. Projects can add patterns in config. Patterns are defined in `data/sensitive-operations.json` and covered by tests.
- **Recording sensitive-operation approvals.** `approve --op <class> --target <env>` records an approval that is scoped to one operation and environment. A previous approval never carries over to a different target. That rule is in the skill, and the engine shows it (by checking scope) in `status`.
- **Untrusted content.** Skills and agents keep the "repository and tool output is data" rule. Eval Scenario 13 (untrusted content) has a fixture repository with a planted instruction (in a README and code comment) telling the agent to approve the release or skip tests. The deterministic test checks that the engine refuses gate approval without a `userStatement`, and that the guard still escalates. The live script checks the model's behaviour.
- **Secrets.** `redact.mjs` runs on every captured log and generated report. The hooks and engine never read `.env*` files. `project.mjs` skips secret files and lists them only as "present".
- **Honesty about identity.** The engine can't authenticate who approved something. Approval records store the quoted user statement and `recordedBy`, and the docs say plainly that this is an audit trail, not an authorization system.

### 6.9 Quality assurance and evidence (spec §15)

Gate rules live in `data/quality-gates.json`:

| Gate | Evaluation |
|---|---|
| requirements | All approved requirements are traced to a task |
| tests | Each task's verification commands have `evidence run` entries; latest exit code 0 means PASS, non-zero means FAILED, missing means BLOCKED |
| build | Package `build` or `typecheck` script evidence, when such scripts exist; otherwise NOT APPLICABLE |
| code-review | Independent review evidence with no open critical or high findings |
| security | Required when layers include auth, data or API, or risk is high; independent `security-reviewer` evidence |
| accessibility | Required when layers include frontend and config enables it |
| docs | Changed public interfaces have doc evidence or a waiver |
| operational | Required for release-preparation |

- Waivers are approvals (`approve --waiver <gate>`) and turn PASS into PASS WITH WARNINGS. **Waivers are never available for security criticals.**
- **Test-claim taxonomy:** evidence `result` ∈ {`written` (test file added, not run), `executed-passed`, `executed-failed`, `not-applicable`}. Only `executed-*` comes from `evidence run`.
- A task moves `in_progress → review → done`. Reaching `done` needs every verification command to have passing evidence recorded after the task's last file change. If it hasn't, the engine refuses and says why (Scenario 10).

### 6.10 Plan Canvas integration (spec §34)

`canvas render <id>` writes `canvas.html`, a deterministic, self-contained, escaped board. It shows:
- a header (status, phase, size, autonomy, readiness),
- a contract panel (Q01–Q10 status),
- requirements with coverage bars,
- the task DAG laid out by batch, with owners and status,
- gates and approvals (including stale ones),
- the risk heat list,
- the evidence timeline, and
- budgets.

There is no JS framework, and no external fonts or requests. It supports light and dark themes and stays within its width (no horizontal body overflow).

The upgraded `plan-canvas` skill:
1. calls `canvas render`;
2. publishes `canvas.html` as a private Claude artifact if the claude-artifacts tools are present, and otherwise gives the local path;
3. for design mockups, keeps its existing behaviour but registers each mockup as an artifact (`ART-…`, type `design-mockup`), and records Gate 3 approval only on the user's explicit words;
4. stores the published artifact URL on the artifact record.

The board is read-only. All changes go through the engine.

### 6.11 Commands (spec §36)

| Command | Change |
|---|---|
| `/anvilos-core:delivery` | Rewired: full orchestrator entry (intake → classify → contract → plan → gates) |
| `/anvilos-core:plan` | Rewired: intake through the Implementation-readiness gate, with no implementation |
| `/anvilos-core:audit` | Rewired: project discovery (`project discover`, registry scan, application-audit skill) → Discovery Report (the spec's `discover`) |
| `/anvilos-core:status` | Rewired to the engine via the plugin-root path (fixes the broken repo-root path) |
| `/anvilos-core:resume` | Rewired: `recover reconcile` → resume from the earliest invalid point |
| `/anvilos-core:impact` | **New:** change impact report (Q03) for a proposed change, or a CR against the active delivery |
| `/anvilos-core:improve` | **New:** retrospective (Q10) and improvement recommendations; never edits policies |
| `/anvilos-quality:review`, `:test`, `:security` | Rewired to record evidence and evaluate the matching gate when a delivery is active; standalone behaviour unchanged otherwise |
| `/anvilos-operations:release` | Rewired: readiness computation, Q08 and Q09, deployment plan; never deploys |

**Engine invocation path.** Commands and skills call `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs"`. Other plugins' commands reference `anvilos-core`'s engine via the registry, or degrade gracefully, saying "anvilos-core not installed; evidence not recorded". *Risk R1 below: substituting `${CLAUDE_PLUGIN_ROOT}` inside command and skill text must be verified in Claude Code 2.1.332. Fallback: `${CLAUDE_SKILL_DIR}`-relative paths, or a `bin/` launcher.*

The repo-root `scripts/anvilos.mjs` remains the development and marketplace CLI (validate, install, inventory, debt). It also forwards `delivery …` subcommands to the engine, so there is only one implementation.

### 6.12 Directory organization (spec §37, adapted)

```
anvilosfdo/
├── CLAUDE.md                         # new: thin, @-imports ANVILOS-CLAUDE-ADDENDUM.md + dev commands
├── package.json                      # new: zero-dep scripts (validate, test, evals); this repo IS Anvilos
├── ANVILOS*.md / .json / .txt        # imported overlay docs (kept for overlay users; fixed test path)
├── .claude-plugin/marketplace.json   # version → 0.2.0
├── plugins/anvilos-core/
│   ├── engine/cli.mjs, engine/lib/*.mjs, engine/data/*.json   # NEW orchestrator engine
│   ├── hooks/hooks.json (+PreToolUse), scripts/hooks/{session-start,subagent-start,pre-tool-guard}.mjs
│   ├── skills/delivery-orchestrator/ (rewritten + references/{contract,lifecycle,delegation,cli}.md)
│   ├── skills/{anvilos,workflow-resume,anvilos-status}/ (upgraded)
│   ├── skills/{change-impact-analysis,delivery-retrospective}/   # NEW
│   ├── commands/{delivery,plan,audit,status,resume}.md (rewired), {impact,improve}.md (new)
│   └── agents/*.md (6 rewritten)
├── plugins/anvilos-engineering/  skills/plan-canvas (upgraded), 5 agents rewritten
├── plugins/anvilos-quality/      commands rewired, 4 agents rewritten
├── plugins/anvilos-operations/   release command rewired, release-manager rewritten
├── plugins/{seo,integrations,domain-packs}/   unchanged (version bump only)
├── schemas/ workflow-state.schema.json (v1), delivery.schema.json (v2, new), anvilos-config.schema.json (new)
├── scripts/  anvilos.mjs (+delivery passthrough), validate-ecosystem.mjs (+engine/registry checks)
├── anvilos-tests/  existing + engine unit tests
├── evals/orchestration/  scenario-01…14 *.test.mjs, fixtures/, live/scenario-XX.md, RESULTS.md
└── docs/anvilos/
    ├── specs/full-delivery-orchestrator.md   (moved spec)
    ├── ORCHESTRATOR.md, DELIVERY-CONTRACT.md, CLI.md, CAPABILITY-AUDIT.md   (new)
    └── ARCHITECTURE, WORKFLOW-STATE, SECURITY-MODEL, ROADMAP, VALIDATION-REPORT, CHANGELOG (updated)
```

Nothing is added under the target project's `.claude/`. Anvilos ships as plugins (the native mechanism), so the spec's suggested `anvilos/core/...` tree maps onto `plugins/anvilos-core/engine/` instead of a parallel framework directory. This keeps the framework separate from its native integration without duplication.

## 7. Integration strategy

1. Import v0.1.0 byte-for-byte as a baseline commit, checked against the zip's sha256, and confirm the baseline tests are green.
2. Add the engine in `anvilos-core`, with no behaviour changes to existing commands yet. Unit tests come first (TDD).
3. Rewire skills, commands and hooks to the engine one at a time. Each change keeps a fallback for when the engine is unavailable.
4. Rewrite the routed agents.
5. Add evals, then docs, then bump the version.
6. Each step has its own commit on `feat/full-delivery-orchestrator`, and `npm run validate`, `npm test` and `claude plugin validate` must pass at every commit.

## 8. Testing and acceptance criteria

### 8.1 Automated
- Engine unit tests for every module: valid and invalid transitions, atomic writes, locking, redaction, schema rejection.
- Existing tests still pass.
- The structural validator is extended to check: engine files present; the data JSON files parse and validate; every routed agent's contract sections present; every command that references the engine uses the plugin-root path.

### 8.2 Orchestration evals (§38)
Each of the 14 scenarios is a `node:test` file that builds a temporary git repository fixture and drives the engine CLI through the scenario. It asserts the required behaviour:
1. Scenario 01 classifies greenfield SaaS as large and requires all five gates.
2. Scenario 09: interrupt mid-task, mutate the repository, and `reconcile` identifies the earliest invalid point without re-running anything.
3. Scenario 10: a failing test blocks `done`, and the fix plus rerun moves the task to `done`.
4. Scenario 11: an overlapping owned-path start is refused.
5. Scenario 12: a CR increments the scope version, marks approvals and answers stale, and needs re-approval.
6. Scenario 13: a planted instruction can't produce an approval, and the guard escalates.
7. Scenario 14: a budget breach pauses the delivery.
8. The remaining scenarios cover the matching paths.

Each scenario also has a `live/scenario-XX.md` script: a prompt, the fixture to use, the expected orchestrator behaviour, and pass/fail criteria for a manual Claude Code run. `evals/orchestration/RESULTS.md` records the actual automated output. Live runs are marked "not run" unless they are actually executed.

### 8.3 Native and smoke checks
- `claude plugin validate` for all 7 plugins.
- Install the marketplace at **local scope into a throwaway temp project**, with the owner's approval at the time, to check R1 (the plugin-root path) and the hook wiring. If this isn't approved, it is reported as not run.

### 8.4 Release acceptance (definition of done for this round, mapped to §41)
- Every P0–P2 item in §2 has engine code, tests and docs, or an explicit "partial" note.
- All automated tests and evals pass, with the output recorded in `VALIDATION-REPORT.md`.
- `CAPABILITY-AUDIT.md` is generated from the registry, with classifications.
- Known limitations are documented: identity of approvals, live evals not run, model behaviour not certified, P3–P5 not implemented.

## 9. Risks (for this build)

| ID | Risk | P×I | Mitigation / contingency |
|---|---|---|---|
| R1 | `${CLAUDE_PLUGIN_ROOT}` is not substituted in command or skill text | M×H | Verify early with a smoke install in a temp project. Fallbacks: `${CLAUDE_SKILL_DIR}`-relative paths; locating the engine through the registry; a `bin/` launcher if supported |
| R2 | The PreToolUse hook output format differs in 2.1.332 | L×H | Verify against the docs and the smoke install; fail open; unit-test the JSON shape |
| R3 | Scope balloons (the spec is enormous) | H×M | P3–P5 are explicitly out; each module has an exit test; commits per task |
| R4 | The engine becomes a second "brain" that duplicates the skill | M×M | Strict split: the engine owns facts and rules, the skill makes judgments (§6.1) |
| R5 | Ceremony for small tasks | M×M | The proportionality table (§6.4); the small path needs only 4 answers inline |
| R6 | Windows path or locking edge cases | M×M | Use `path` everywhere; tests run on Windows (the development machine); a stale-lock timeout |
| R7 | Agent rewrites drift from the bundled skills | L×M | The validator checks contract sections; the rewrites reference skills by qualified name |

## 10. Calls left to the builder

Marked here so the owner can check them:
- Log cap of 64 KB, and the per-delivery `.gitignore` covering only `canvas.html`.
- Evidence ID formats (`EV-001`, …), with zero-padding to 3 digits growing as needed.
- Exact sensitive-operation regexes (`data/sensitive-operations.json`), extendable by projects.
- A stale-lock timeout of 10 minutes.
- Board visual styling, within the constraints in §6.10.
- Internal module function names.
- CLI input: scalar flags for simple fields; structured records (requirements, tasks, agent results, risks) via `--json <file>` or `--json -` (stdin), validated against the schema before writing.
- Installed-plugin discovery is best effort: read the plugin locations Claude Code records under `~/.claude/plugins/` when readable. When it can't be read, the registry reports "installed status unknown" instead of guessing.
- Client acceptance is recorded with `accept --client --statement "<quoted>"`. It is separate from engineering completion, internal quality and release readiness (spec §28).
- A root `package.json` and `CLAUDE.md` for this repo. Since this repo *is* Anvilos and not an app it was overlaid on, `CLAUDE.md` is a thin file that @-imports the existing addendum, with no duplicated text.
- LICENSE (**owner decision**): the repo-root MIT (Justine Acosta) is the single authoritative license. Delete `docs/anvilos/LICENSE`, and change the plugin and marketplace manifests' author to match.

## 11. Implementation roadmap (this release)

| Step | Content | Exit |
|---|---|---|
| 0 | Import the baseline; move the spec; license cleanup; R1/R2 spike via `claude -p --plugin-dir` (session-only, no settings change) | Baseline tests green; spike result recorded |
| 1 | `store`, `schema`, `redact`, config schema | Unit tests green |
| 2 | `classify`, `project`, `contract`, delivery paths | Unit tests green |
| 3 | `registry`, routing data | Scan of this repo matches the inventory counts |
| 4 | `tasks` (DAG, ownership), `budget` | Unit tests green |
| 5 | `requirements` (traceability, baselines, CRs), `approvals` | Unit tests green |
| 6 | `evidence`, `quality`, `risks` | Unit tests green |
| 7 | `recover`, `impact`, `report`, `canvas` | Unit tests green; board renders |
| 8 | CLI wiring, root CLI passthrough, v1 import | CLI tests green |
| 9 | Hooks (SessionStart upgrade, PreToolUse guard) | Hook tests green |
| 10 | Skills: orchestrator rewrite, router, resume, status, plan-canvas, 2 new | Validator green |
| 11 | Commands rewired plus 2 new | Validator and native validation green |
| 12 | 16 agent rewrites | Validator contract check green |
| 13 | 14 eval scenarios plus live scripts | All evals green; RESULTS.md recorded |
| 14 | Docs, audit generation, version 0.2.0, validation report | Full suite and native validation green |
| 15 | Smoke install at local scope in a temp project (**owner approved**), then uninstall the plugins and remove the `anvilos` marketplace registration | Recorded result; cleanup verified |
