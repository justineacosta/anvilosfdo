# Orchestrator operations detail

Loaded on demand from the delivery-orchestrator skill. `ENGINE` means `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs"`.

## Proportionality detail

| Size | Gates | Contract | Typical work |
|---|---|---|---|
| small | scope, release | q01, q03, q07, q08 required (inline `--summary` allowed); others optional | Bug fix or small change in one area |
| standard | scope, implementation, release | all ten, as reports | A feature touching several modules |
| large | scope, architecture, design, implementation, release | all ten, as full reports | New product, multi-team or high risk |

Any `db` or `data` layer also requires q09 (recovery). A registered design mockup adds the design gate. Autonomy defaults to Level 3 (supervised): the engine refuses implementation tasks at Level 1 (advisory) and Level 2 (planning only). Level 5 is not available. Projects override the defaults in `.anvilos/config.json`.

## Contract: when each question is answered

| Question | Answer during | Engine support |
|---|---|---|
| q01 What needs to be delivered? | Intake, Requirements | `req add`, `report render q01`; the scope gate needs it |
| q02 Why does it need to be delivered? | Intake | `report render q02`; the scope gate needs it (standard/large) |
| q03 What will be affected? | Discovery | `impact … --write`; the implementation gate needs it |
| q04 Which capabilities should do the work? | Planning | `registry route`, `report render q04` (owners checked against the registry) |
| q05 How should the work be coordinated? | Planning | `task plan`, `report render q05` |
| q06 What can go wrong? | Discovery onward | `risk add`/`risk none`, `report render q06` |
| q07 How will we prove it works? | Planning, QA | `report render q07` (requirement → verification matrix) |
| q08 Is it safe to release? | Release | **computed only**: `quality readiness` |
| q09 Can we recover if something fails? | Planning, Release | `report render q09`; required for large deliveries or data layers |
| q10 How can the next delivery be better? | After delivery | delivery-retrospective skill; required before `delivery complete` |

## Capability selection detail

- Intents for `ENGINE registry route <intent>`: new-feature, existing-app-assessment, build-ui, build-api, wire-module, defect, security-review, quality-gate, deployment, database-migration, seo, provider-integration, visual-planning, change-impact, retrospective, challenge.
- Bare skill names resolve to installed equivalents (for example superpowers' brainstorming, TDD and debugging) first; with none installed, the eight core methods resolve to `anvilos-core:engineering-methods`, and `registry route` shows which method it stands in for.
- Explain each choice in Q04: expertise, complexity, permissions, cost, and the agent's model and effort (policy in AGENT-REGISTRY.md).
- Native workflow modules (Workflow tool) are optional accelerators, used only when the user has opted into multi-agent workflows. Pass `args: { target, brief }` (brief = `ENGINE status --brief`), and `agents` or `include` to skip steps that don't apply; record each returned result as evidence by the agent that produced it.

## Parallel work

- Use `ENGINE task plan` batches. Only tasks in the same batch with non-overlapping owned paths may run concurrently. Start every agent in a batch in one turn.
- Settle shared contracts (API schemas, migrations, shared types) as earlier dependency tasks.
- If writers overlap, isolate both in worktrees (`--isolation worktree`, using the Agent tool's `isolation: "worktree"` or the worktree-management method) or run them sequentially. The engine refuses unsafe overlap.
- Stop parallel work when new information invalidates its assumptions. Reconcile, then continue. You own integration and final verification.

## Approvals and sensitive operations detail

- If prerequisites are unmet, the engine lists them. Satisfy them rather than asking the user to override.
- **Scope changes:** `ENGINE cr add`, then `ENGINE cr approve <CR> --statement …` with the user's words; refresh the stale answers and re-approve the affected gates.
- **Sensitive operation classes** for `ENGINE approve --op <class> --target <env> --statement …`: deploy, publish, migration, destructive, force-push, secrets, infra, external-write, credential-change, financial. Record before acting. The PreToolUse guard also makes Claude Code ask before such commands run.
- **Client acceptance** (`ENGINE accept --client`) is separate from engineering completion and release readiness.

## Debugging and remediation

1. Reproduce the failure. 2. Gather evidence. 3. Find the root cause (prefer an installed systematic-debugging skill). 4. Assess side effects. 5. Fix. 6. Re-run with `ENGINE evidence run`. 7. Record the outcome. Escalate failures you can't resolve.

Waivers (`approve --waiver <gate>`) need the user's words and never apply to critical security findings.

## Recovery detail

`ENGINE recover reconcile` changes no work state (it only appends a `recover.reconciled` history entry) and never re-runs anything. Explain its findings, resume from `earliestInvalidPhase`, re-verify stale evidence, never repeat external or irreversible operations without checking real system state first, and trust the repository over a record that contradicts it. For v0.1.0 workflows, offer `ENGINE delivery import-workflow <id>`.

Recovering an interrupted AI workflow (this engine) is different from recovering a failed application or production system (Q09 plans, which are human-authorized).

## Reporting detail

- `ENGINE report render <q01…q10|final>` refreshes the data-derived sections and keeps human-written text.
- `ENGINE canvas render` writes the read-only delivery board; the plan-canvas skill publishes it as a private Claude artifact when that tool is available, and gives the local path otherwise.
- Final summaries keep apart engineering completion, internal quality approval, release readiness and client acceptance.
