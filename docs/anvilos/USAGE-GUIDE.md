# Anvilos usage guide

**Version 0.7.1.** Anvilos is a set of Claude Code plugins that turn Claude into a governed software-delivery team. The **Full Delivery Orchestrator** is a skill plus a deterministic engine. It plans work, delegates to specialist agents, checks evidence, and stops at the approval gates you control.

**Pick your path:**

| You are… | Read |
|---|---|
| A client, manager or stakeholder | [1. For clients and stakeholders](#1-for-clients-and-stakeholders) |
| Installing Anvilos for the first time | [2. Install and set up](#2-install-and-set-up), then [3](#3-core-concepts-in-five-minutes) and [4](#4-everyday-use-in-claude-code) |
| Driving deliveries day to day | [4](#4-everyday-use-in-claude-code), [5 (verified walkthrough)](#5-verified-walkthrough-a-complete-bug-fix-delivery), [6 (every command)](#6-every-command-with-an-example), [9 (recipes)](#9-recipes) |
| Looking for a specific skill or agent | [8. Plugins one by one](#8-plugins-one-by-one) and the [catalog](#appendix-complete-skill-and-agent-catalog) |

---

## 1. For clients and stakeholders

**What Anvilos does.** When a developer asks Claude to build or fix something, Anvilos makes the work follow a disciplined path:
- understand the request;
- agree the scope with you;
- plan;
- build;
- prove it works;
- check that it's safe to release;
- hand over.

Each step leaves a written record in the project, under `.anvilos/deliveries/<name>/`.

**The ten questions every delivery must answer.** Small fixes answer a few of them; larger work answers all ten.

| # | Question | What you get |
|---|---|---|
| Q01 | What needs to be delivered? | Scope and requirements brief |
| Q02 | Why does it need to be delivered? | Business context and expected outcomes |
| Q03 | What will be affected? | Change impact assessment |
| Q04 | Which capabilities should do the work? | Who (which specialist agents) does what, and why |
| Q05 | How should the work be coordinated? | Execution plan: order, dependencies, owners |
| Q06 | What can go wrong? | Risk register with mitigations |
| Q07 | How will we prove it works? | Verification strategy and evidence |
| Q08 | Is it safe to release? | Release readiness assessment, **computed from evidence, never typed in** |
| Q09 | Can we recover if something fails? | Recovery and continuity plan |
| Q10 | How can the next delivery be better? | Retrospective and improvements |

**Approval gates: where your "yes" is needed.** Anvilos stops and asks before moving past each gate. Your exact words are recorded. If the scope or plan changes afterwards, the approval expires and you'll be asked again.

| Gate | You approve | Used for |
|---|---|---|
| Scope | Requirements, priorities, what's out of scope | Every delivery |
| Architecture | System design and technology choices | Large deliveries |
| Design | UX direction and screens (mockups) | Large deliveries, or whenever mockups are made |
| Implementation readiness | The task plan, owners and verification strategy | Standard and large deliveries |
| Release | That the evidence supports releasing | Every delivery |

**Release readiness statuses:**
- **APPROVED:** everything required has passing, current evidence.
- **APPROVED WITH WARNINGS:** ready, with known minor items (listed).
- **NOT READY:** work or evidence is missing.
- **BLOCKED:** something failed or a serious risk is unmitigated.

**"Done" means four separate things,** each tracked on its own:
1. *engineering complete*: all tasks have passing evidence;
2. *internal quality approved*;
3. *release readiness*;
4. *client acceptance*: your sign-off, recorded separately.

**What Anvilos never does by itself:**
- deploy to production;
- run production database migrations;
- delete data;
- change credentials or permissions;
- publish packages;
- send anything to an external service.

All of these need explicit approval, and Claude Code also asks before running such commands.

**What the records are and aren't.** Approval records are an audit trail of what was said. They aren't a login system, so the engine can't verify who typed a statement. Anvilos is a delivery discipline, not a compliance certification.

---

## 2. Install and set up

### 2.1 Prerequisites

| Need | Version | Why |
|---|---|---|
| [Claude Code](https://claude.com/claude-code) | 2.1.x (tested on 2.1.332; hooks verified in exec form on 2.1.346) | Runs the plugins |
| Node.js | 20 or newer (20.15.1+ recommended; tested on 26.7.0) | Runs the engine, hooks and CLI |
| Git | any recent | Change tracking, evidence freshness, recovery |
| Python | 3.10 or newer (**only** for the SEO helper scripts) | `plugins/anvilos-seo/scripts/*.py` |

Windows, macOS and Linux are supported by design; this release was tested on Windows 11.

### 2.2 Get Anvilos

```bash
git clone https://github.com/justineacosta/anvilosfdo.git
cd anvilosfdo
npm run validate      # structural check: should print "Anvilos structural validation: PASS"
npm test              # optional: engine, CLI, hook and helper tests
```

### 2.3 Install the plugins into your project

Run these **from your application's folder**, pointing at the Anvilos checkout:

```bash
cd /path/to/your-app
# 1) Preview: shows the exact `claude plugin` commands and changes nothing
node /path/to/anvilosfdo/scripts/anvilos.mjs install --scope project --plugins all
# 2) Apply
node /path/to/anvilosfdo/scripts/anvilos.mjs install --scope project --plugins all --apply
```

- **Scope:** `--scope project` is shared with your team via `.claude/settings.json`, `--scope local` is just you in this project, and `--scope user` covers all your projects.
- **Plugin choice:** `--plugins anvilos-core,anvilos-engineering,anvilos-quality,anvilos-operations` installs a subset. `anvilos-core` is required for the orchestrator; the others are optional.
- **What `--apply` does:** it validates every plugin natively, registers the local `anvilos` marketplace, then installs each plugin.

Then, in Claude Code:

```text
/reload-plugins
```

Check with `claude plugin list`: each `anvilos-*@anvilos` plugin should show `✔ enabled` and version 0.7.1.

**Other ways to load the plugins**
- **Try without installing** (this session only; settings untouched):
  ```bash
  claude --plugin-dir /path/to/anvilosfdo/plugins/anvilos-core --plugin-dir /path/to/anvilosfdo/plugins/anvilos-quality
  ```
- **From GitHub:** `claude plugin marketplace add justineacosta/anvilosfdo`, then `claude plugin install anvilos-core@anvilos`. This is the standard Claude Code mechanism. This release was tested with the local-folder install above, not the GitHub route.

**Updating.** A local-folder marketplace reads plugins straight from your checkout. Run `git pull` in `anvilosfdo`, then `/reload-plugins`.

**Uninstalling:**
```bash
claude plugin uninstall anvilos-core@anvilos --scope project   # repeat for each plugin
claude plugin marketplace remove anvilos
```

### 2.4 Optional project configuration

The easy way (0.7.0): run `/anvilos-core:settings`, or open the panel beside the chat with `/anvilos-settings`. The panel opens at once. `/anvilos-settings:panel` does the same through Claude. Both offer presets (Balanced, today's defaults; Lean; Strict), then let you adjust autonomy, gates, budgets and which Anvilos plugins are on. They show every change as old → new, and save only after you confirm. They keep the scope and release gates on for every size, leave keys they don't know alone, and refuse to save if the file changed after you previewed. Both go through the engine's `config` command (`config show`, `preview`, `apply --expect <fingerprint>`, `config plugins`).

Or create `.anvilos/config.json` in your app by hand. It is validated against `schemas/anvilos-config.schema.json`:

```json
{
  "projectId": "my-shop",
  "autonomy": 3,
  "gates": { "bySize": { "small": ["scope", "release"] } },
  "budgets": { "small": { "agentDispatches": 15 }, "standard": { "agentDispatches": 40 }, "retriesPerTask": 3, "parallelWriters": 3 },
  "quality": { "requireAccessibilityReviewForUiChanges": true },
  "sensitiveOperations": { "extraPatterns": ["\\bmake\\s+release\\b"] }
}
```

- **Autonomy:**
  - 1 advisory: analysis only.
  - 2 planning: no implementation.
  - **3 supervised (the default).**
  - 4 controlled autonomy.

  Level 5 isn't available. No autonomy level relaxes approvals.
- **Budgets** cap agent dispatches, retries and parallel writers, and, per size, tokens (`estimatedTokens`) and cost (`estimatedCostUsd`, an API list-price equivalent). Token and cost limits use metered numbers once `budget meter --record` has run, and estimates before that. A breach **pauses** the delivery until you decide.
- **`extraPatterns`** adds commands the guard should ask about.

### 2.5 What to commit

- **Commit** `.anvilos/deliveries/`. It's the audit trail: records, reports, redacted evidence logs, checkpoints.
- **Don't commit** `canvas.html`. Each delivery folder ignores it automatically.
- **Optional:** ignore `.anvilos/state/`, which holds v0.1.0 workflow files. See `ANVILOS-GITIGNORE.txt`.

### 2.6 A shell shortcut for the engine CLI (optional)

You rarely need the CLI directly; Claude runs it for you. It's handy for inspecting state or for CI:

```bash
# bash/zsh
alias anvilos='node /path/to/anvilosfdo/plugins/anvilos-core/engine/cli.mjs'
```
```powershell
# PowerShell
function anvilos { node C:\path\to\anvilosfdo\plugins\anvilos-core\engine\cli.mjs @args }
```

From the Anvilos checkout, `node scripts/anvilos.mjs delivery <args>` forwards to the same engine.

---

## 3. Core concepts in five minutes

| Concept | What it is |
|---|---|
| **Delivery** | One unit of work (a fix, feature or product). It lives in `.anvilos/deliveries/<id>/delivery.json`, written **only** by the engine |
| **Engine** | `plugins/anvilos-core/engine/cli.mjs`: deterministic rules and state, with no AI inside. Exit codes: `0` ok, `1` usage error, `2` **rule refusal** (read the message), `3` **budget breach** (delivery paused) |
| **Orchestrator** | The `delivery-orchestrator` skill. Claude's playbook for running a delivery through the engine |
| **Classification → path** | Type + size + risk + layers decide the lifecycle *path* (14 paths, e.g. `bug-fix`, `feature-change`, `greenfield-product`, `challenge`), its phases, its gates and which questions are required |
| **Phases** | 00 intake → 01 discovery → 02 requirements → 03 architecture → 04 design → 05 planning → 06 implementation → 07 QA → 08 security → 09 release → 10 handoff → 11 improvement. A path uses a subset. Phases advance automatically on approvals, task starts, readiness and completion; deliberate skips use `delivery phase … --status skipped --reason` |
| **Tasks** | Owned units of work: owner agent, owned paths, dependencies, acceptance criteria, verification commands. Overlapping writers are refused unless isolated in git worktrees |
| **Evidence** | `evidence run` *actually runs* a command and records exit code, redacted log and a fingerprint of the files. A task completes only with **passing, current** evidence. Reviews are recorded with `evidence record` and must come from someone other than the task owner |
| **Quality gates** | requirements, tests, build, code-review, security, accessibility, docs, operational, design-fidelity (with a Claude Design canvas), challenge-integrity (challenges only). Status: PASS / PASS WITH WARNINGS / BLOCKED / FAILED / NOT APPLICABLE. Stale evidence (files changed since) blocks |
| **Readiness** | APPROVED / APPROVED WITH WARNINGS / BLOCKED / NOT READY, computed from the gates, risks and approvals |
| **Guard** | A hook that makes Claude Code **ask you** before sensitive Bash or PowerShell commands (deploys, publishes, migrations, force-pushes, destructive deletes, reading `.env`). It never approves or blocks on its own |
| **Recovery** | `recover reconcile` compares the record with the repository after an interruption. It never re-runs anything |
| **Board** | `canvas render` makes a read-only HTML view of the delivery. The `plan-canvas` skill can publish it as a private Claude artifact |
| **Design handoff** | `design import` records a verified snapshot of a Claude Design canvas in the delivery. Each screen becomes a design-mockup artifact, which adds the design gate, and the `design-fidelity` quality gate requires an independent review of every built screen. `design diff` compares a fresh snapshot: a changed screen makes the design approval stale and blocks its tasks until a change request is accepted or the change is declined |
| **Challenge mode** | `challenge start` creates a lighter delivery for a timed challenge: only the scope gate, a deadline clock with phases (explore, converge, secure, submit-now, over), fingerprinted scores (`score run`), a CSV `submission check` and the `challenge guard` honesty scan behind the `challenge-integrity` gate. `challenge submit` prepares the final file and never uploads it (recipe in §9) |

---

## 4. Everyday use in Claude Code

You talk to Claude normally. The slash commands are shortcuts into the right skills, and Claude runs the engine for you and stops for your decisions.

**A typical feature, in conversation:**

1. You: `/anvilos-core:delivery Add CSV export to the orders page`
2. Claude reads the project, asks a confirm-the-details question (format, columns, who can export), then classifies the work. For example: feature-change, standard size, layers frontend and api.
3. Claude creates the delivery, discovers the project, writes testable requirements and the Q01/Q02 briefs, then asks for **scope approval**. You answer in your own words; Claude records them.
4. Claude plans the work: impact (Q03), owners (Q04), coordination (Q05), risks (Q06) and verification (Q07). It shows you the plan and asks for **implementation approval**.
5. Claude delegates each task to a specialist agent, such as `anvilos-engineering:frontend-engineer`. Before each dispatch it records a budget entry. It runs the verification commands itself as evidence and completes a task only when they pass.
6. Independent reviewers (`anvilos-quality:code-reviewer`, `anvilos-quality:security-reviewer`) review the work, and their findings are recorded.
7. Claude computes **release readiness**, shows the Q08/Q09 reports, and asks for **release approval**. Deployment is a separate step you run, or explicitly authorize per environment.
8. Handoff: the final report, the board, and a retrospective (Q10).

**Just say "use anvilos".** You don't have to remember the slash commands.
- **"use anvilos"** or **"anvilos help"** loads the `anvilos` router skill. It runs `status --brief`:
  - If a delivery is in progress, it shows where things stand and offers `/anvilos-core:resume`.
  - If not, it says so and offers the command menu (delivery, plan, status, resume, impact, audit).

  It starts nothing until you name a task.
- **"use anvilos to add CSV export to the orders page"** names a task, so it goes into the full delivery loop above, exactly like `/anvilos-core:delivery`.

Plain words depend on Claude matching the router skill's description. The slash commands always work.

**Checking in at any time:** type `/anvilos-core:status`. **After a crash or a new session:** type `/anvilos-core:resume`. The session-start hook also shows the active delivery's status.

---

## 5. Verified walkthrough: a complete bug-fix delivery

Everything below **was actually run** on 2026-12-08 (Windows 11, Node 26.7.0). The output is real; only machine-specific values (hashes, timings) differ on your machine. Claude normally runs these commands for you through `/anvilos-core:delivery`; here they're shown directly so you can see each rule work. `anvilos` is the alias from §2.6.

**The project:** a tiny shop with a bug. `total(100, 10, 5)` should be 95, but shipping is dropped when a discount applies.

```text
src/total.js        export function total(subtotal, discount, shipping) {
                      return discount > 0 ? subtotal - discount : subtotal + shipping;   // BUG
                    }
tests/total.test.js test('discount and shipping both apply', () => assert.equal(total(100, 10, 5), 95));
package.json        "scripts": { "test": "node --test tests/total.test.js" }
```

### Step 1: Classify (preview only; writes nothing)

```text
$ anvilos delivery classify --type bug-fix --size small --risk low --layers backend
path: bug-fix
phases: 00-intake → 01-discovery → 06-implementation → 07-qa → 10-handoff
gates: scope, release
required questions: q01, q03, q07, q08
playbook: docs/anvilos/workflows/bug-fix.md
```

### Step 2: Create the delivery and learn the project

```text
$ anvilos delivery init shipping-total --type bug-fix --size small --risk low --layers backend --title "Total ignores shipping when a discount applies" --request "The checkout total is wrong when a discount and shipping are both applied."
Delivery shipping-total created (bug-fix, small); gates: scope, release; active.

$ anvilos project discover
Technologies: Node.js
Package manager: npm; scripts: test=node --test tests/total.test.js
CI: none; test dirs: tests
No secret files detected at root.
Git HEAD: 6aa89ea…
```

### Step 3: Impact (Q03 facts)

```text
$ anvilos impact src/total.js --write
## Change impact facts (engine-generated)
### Matched files
- src/total.js
### References
- src/total.js:2 — `export function total(subtotal, discount, shipping) {`
- tests/total.test.js:3 — `import { total } from '../src/total.js';`
- …
### Tests touching these files
- tests/total.test.js
```

`--write` saves this into `reports/q03-impact.md`. `.env` files are never read.

### Step 4: Requirement, contract and the scope gate

```text
$ anvilos req add --input - <<< '{"text":"Total includes shipping when a discount applies","kind":"functional","priority":"must","acceptance":["total(100,10,5) = 95"]}'
Added REQ-001: Total includes shipping when a discount applies

$ anvilos contract check
q01 * unanswered What needs to be delivered?
…
Missing required: q01, q03, q07, q08
(* = required for this delivery size)

$ anvilos approve scope --statement "Yes, approve that scope"
Anvilos: cannot approve scope: contract q01 is not answered (or is stale)      ← exit 2: the gate refuses
```

Answer the required questions (small deliveries may use a one-line `--summary`), then approve:

```text
$ anvilos contract answer q01 --status answered --summary "Fix total() so shipping is added when a discount applies"
$ anvilos contract answer q03 --status answered --summary "Only src/total.js; covered by tests/total.test.js"
$ anvilos contract answer q07 --status answered --summary "Regression test tests/total.test.js reproduces then verifies"
$ anvilos approve scope --statement "Yes, approve that scope"
APR-001: scope approved (checkpoint checkpoints/001-scope-approved.json)
```

> In Claude Code, `--statement` is always **your** words from the conversation. Claude must never invent or infer an approval.

### Step 5: Plan and start the task

```text
$ anvilos task add --input - <<< '{"title":"Fix total() shipping with discount","owner":"anvilos-engineering:backend-engineer","kind":"implementation","ownedPaths":["src/**"],"requirements":["REQ-001"],"acceptance":["total(100,10,5) = 95"],"verification":["npm test"]}'
Added T-001: Fix total() shipping with discount

$ anvilos task plan
batch 1: T-001
critical path: T-001

$ anvilos budget dispatch --agent anvilos-engineering:backend-engineer --task T-001
dispatches 1/15

$ anvilos task start T-001
T-001: in_progress
```

### Step 6: Reproduce, fix, prove

```text
$ anvilos evidence run --task T-001 --kind test -- npm test
EV-002: executed-failed (exit 1, 536 ms) — log evidence/EV-002.log      ← the bug, reproduced and recorded
```

The fix is `return subtotal - discount + shipping;`. The agent reports back:

```text
$ anvilos task submit T-001 --result - <<< '{"agent":"anvilos-engineering:backend-engineer","status":"complete","summary":"Shipping was dropped in the discount branch; now always added.","filesChanged":["src/total.js"]}'
T-001: review

$ anvilos task complete T-001
Anvilos: task T-001 cannot complete without passing, current evidence: failed: npm test (EV-002). …   ← exit 2

$ anvilos evidence run --task T-001 --kind test -- npm test
EV-003: executed-passed (exit 0, 519 ms) — log evidence/EV-003.log

$ anvilos task complete T-001
T-001: done
```

### Step 7: Independent reviews and release readiness

The `backend` layer makes the security gate required, so both a code review and a security review are needed, each from someone other than the task owner:

```text
$ anvilos evidence record --input - <<< '{"kind":"review","gate":"code-review","summary":"Logic correct; regression test covers the case","producedBy":"anvilos-quality:code-reviewer","relatesTo":["T-001"],"result":"approved","findings":[]}'
EV-004: review approved
$ anvilos evidence record --input - <<< '{"kind":"review","gate":"security","summary":"Pure function; no input from users or secrets involved","producedBy":"anvilos-quality:security-reviewer","relatesTo":["T-001"],"result":"approved","findings":[]}'
EV-005: review approved

$ anvilos quality readiness
Release readiness: APPROVED
Production deployment still requires explicit approval (`approve release` and `approve --op deploy --target production`).

$ anvilos approve release --statement "Ship the fix"
APR-002: release approved (checkpoint checkpoints/002-release-approved.json)
```

(If you skip the security review, readiness says `NOT READY — quality gate security BLOCKED: independent review required`, and `approve release` is refused. That really happened in the first run.)

### Step 8: The guard, status, reports and board

```text
$ anvilos guard check "vercel deploy --prod"
SENSITIVE (deploy, vercel-prod) → Claude Code will ask.
Anvilos: deploy operation (vercel-prod). Active delivery shipping-total: release gate approved, readiness APPROVED; no operation approvals recorded. Confirm only if you intend this exact operation on this target.

$ anvilos status --brief
Delivery shipping-total: Total ignores shipping when a discount applies
Status in_progress · phase 10-handoff · path bug-fix · small/low · autonomy L3 · scope v1
Gates: scope=approved, release=approved
Contract missing: none
Tasks: done 1 · ready: none
Release readiness: APPROVED · risks open 0 (unmitigated high/critical: none)
Budget: dispatches 1/15

$ anvilos report render final
Wrote reports/final-report.md (generated facts refreshed; human sections preserved).
$ anvilos canvas render
Board written: .anvilos/deliveries/shipping-total/canvas.html
$ anvilos recover reconcile
State matches the repository; no reconciliation findings. Continue from the recorded phase.
```

### Step 9: Retrospective and completion

```text
$ anvilos contract answer q10 --status answered --summary "Regression test first made the fix fast; add a discount+shipping case to the standard test template"
$ anvilos delivery complete
Delivery shipping-total: completed (engineering complete; production release and client acceptance are separate).

$ anvilos delivery phases
  00-intake          completed
  01-discovery       completed
  06-implementation  completed
  07-qa              completed
> 10-handoff         completed
```

**What's left in the project:**
- `delivery.json`
- two checkpoints
- the test logs `EV-002` and `EV-003` (redacted)
- `reports/q03-impact.md`, `q08-readiness.md` and `final-report.md`
- `canvas.html` (git-ignored)
- `.anvilos/project.json`

---

## 6. Every command, with an example

Commands are namespaced by plugin. Each one loads the right skills; Claude does the rest and stops at decisions. "**What happens**" describes the intended behaviour; the walkthrough above shows real output.

### anvilos-core

| Command | Example | What happens |
|---|---|---|
| `/anvilos-core:delivery [goal]` | `/anvilos-core:delivery Add CSV export to the orders page` | Full orchestrated delivery: classify, record, ask for approval at each gate, delegate, collect evidence, then readiness and handoff (§4) |
| `/anvilos-core:plan [goal]` | `/anvilos-core:plan Migrate auth from sessions to JWT` | Same as `delivery`, but stops at the **implementation-readiness gate**. You get requirements, risks, a task plan, Q01–Q07 and the board, and nothing is built |
| `/anvilos-core:audit [scope]` | `/anvilos-core:audit the admin area` | Read-only discovery: `project discover`, `registry scan` and the `application-audit` skill. You get a prioritized, evidence-backed discovery report |
| `/anvilos-core:status [--json]` | `/anvilos-core:status` | Phase, gates, missing contract answers, tasks, readiness, risks, budget and the next action |
| `/anvilos-core:resume [id]` | `/anvilos-core:resume shipping-total` | Runs `recover reconcile` first, explains interrupted or stale items, resumes from the earliest invalid phase, and never repeats external actions automatically |
| `/anvilos-core:impact <targets>` | `/anvilos-core:impact src/billing/*.ts invoiceTotal` | Q03 impact: references, tests, owning tasks, regression and compatibility analysis. Drafts a change request if approved scope would change |
| `/anvilos-core:improve [id]` | `/anvilos-core:improve` | Retrospective (Q10) from the recorded history. Proposes improvements but **never edits policies, gates or permissions** |
| `/anvilos-core:challenge [description]` | `/anvilos-core:challenge A 3-hour prediction challenge, accuracy, target 0.8` | Timed challenge: confirms the details, starts the deadline clock, records fingerprinted scores, checks the submission format and runs the honesty guard. Never uploads anything |
| `/anvilos-core:settings [section \| preset <name>]` | `/anvilos-core:settings preset lean` | Guided settings: presets, autonomy, gates per job size, budgets (including token and cost limits) and which Anvilos plugins are on. Shows old → new and saves only after you confirm. Scope and release gates always stay on |
| `/anvilos-core:debt [--out <path>]` | `/anvilos-core:debt --out docs/debt.json` | Lists `shortcut:` / `anvilos-debt:` markers in code and flags those without an `\| upgrade when: <trigger>` |

### anvilos-engineering

| Command | Example | What happens |
|---|---|---|
| `/anvilos-engineering:requirements [goal]` | `/anvilos-engineering:requirements Customer self-service refunds` | Actors, flows, constraints, edge cases, out-of-scope items and testable acceptance criteria |
| `/anvilos-engineering:canvas [feature]` | `/anvilos-engineering:canvas New onboarding checklist` | Plan Canvas: 1–4 distinct mockups in your design system. Each is registered as an artifact, which adds the design gate; approval is recorded only from your words. Can also publish the delivery board |
| `/anvilos-engineering:design-handoff <canvas link> | check` | `/anvilos-engineering:design-handoff https://claude.ai/artifact/…` | Hands off a Claude Design canvas: snapshot, screen inventory, tokens in your theme format, a reviewed component map, data needs, one task per screen and the design gate. `check` compares a fresh snapshot and turns any change into a change request (see §9, "Hand off a Claude Design canvas") |
| `/anvilos-engineering:wire [module]` | `/anvilos-engineering:wire customer management screens` | Connects screens, forms, APIs and persistence end to end, removes mocks and dead buttons, and adds workflow tests |

### anvilos-quality

| Command | Example | What happens |
|---|---|---|
| `/anvilos-quality:review [scope]` | `/anvilos-quality:review T-003` | Independent read-only review with file:line findings and severities. With an active delivery, recorded as `code-review` evidence (the reviewer is never the task owner) |
| `/anvilos-quality:test [scope]` | `/anvilos-quality:test checkout` | Risk-based tests, actually run. With an active delivery, each run goes through `evidence run` |
| `/anvilos-quality:security [scope]` | `/anvilos-quality:security the payments API` | Threat model and independent security review. Critical findings block release and can't be waived |

### anvilos-operations

| Command | Example | What happens |
|---|---|---|
| `/anvilos-operations:release [version]` | `/anvilos-operations:release 1.4.0` | Readiness, the Q08/Q09 reports, deployment plan, rollback, monitoring and smoke checks. **Never deploys**; production needs `approve --op deploy --target production` |
| `/anvilos-operations:incident [symptom]` | `/anvilos-operations:incident 500s on /checkout since 14:05` | Severity, scope, facts, containment options and communications. No destructive remediation without approval |

### anvilos-integrations

| Command | Example | What happens |
|---|---|---|
| `/anvilos-integrations:integrate [provider]` | `/anvilos-integrations:integrate Stripe webhooks` | Discovers the tools and scopes actually available and designs the adapter and tests. Never connects tools or writes externally without you |

### anvilos-seo

| Command | Example | What happens |
|---|---|---|
| `/anvilos-seo:audit <URL or dataset>` | `/anvilos-seo:audit ./site-export` | Site SEO audit within authorized scope, using local data and the helper scripts. Never invents metrics |
| `/anvilos-seo:page <URL>` | `/anvilos-seo:page https://example.com/pricing` | Single-page review: technical, content, schema, UX |

### anvilos-domain-packs

| Command | Example | What happens |
|---|---|---|
| `/anvilos-domain-packs:domain [domain + goal]` | `/anvilos-domain-packs:domain e-commerce: add bundle pricing` | Loads only the relevant domain skill (e-commerce, CRM/CMS, AI agents, mobile, data, growth, game, multi-tenant SaaS) |

### anvilos-settings

| Command | Example | What happens |
|---|---|---|
| `/anvilos-settings:panel` | `/anvilos-settings:panel` | Opens the settings panel beside the chat: tabs for Preset, General, Gates, Budgets and Plugins, a pending-change count, then Preview (old → new) and Save. Needs a Claude Code build with function-hook plugins; `/anvilos-core:settings` offers the same settings everywhere |

---

## 7. Workflows

Anvilos has two kinds of workflow.

**Native workflow modules** (`plugins/*/workflows/*.js`, 13 of them)
- **What they are:** parallel *analysis* fan-outs that run several specialist agents at once.
- **When they run:** only when your Claude Code supports the Workflow tool **and you opt in**, for example: *"use a workflow"* or *"run the anvilos feature-delivery workflow on the checkout module"*.
- **What they don't do:** they never deploy, migrate or write externally.
- **How they run (0.6.0):** each step is the real specialist agent, with the target (and the active delivery's brief) in its prompt and a structured result back. Two map the code once and share the map; three end with a synthesis step. You can limit them: *"run quality-gate with only code-reviewer and security-reviewer"*.

**Playbooks** (`docs/anvilos/workflows/*.md`, 24 of them)
- **What they are:** human-readable phase contracts for the same processes, usable anywhere.
- **How the orchestrator uses them:** it picks a delivery path and points at the matching playbook.

| Native workflow | Example request | What it does |
|---|---|---|
| `anvilos-core:feature-delivery` | "Run the feature-delivery workflow for saved carts" | Product, architecture and QA analysis in parallel; returns requirements, risks and a verification strategy |
| `anvilos-core:brownfield-audit` | "Run the brownfield-audit workflow on this repo" | Maps an existing app and produces a prioritized remediation backlog |
| `anvilos-core:security-review` | "Run the security-review workflow on auth" | Threat modelling plus an independent read-only security review |
| `anvilos-core:release-readiness` | "Run the release-readiness workflow for 2.0" | Collects quality and operational evidence and makes a recommendation; never deploys |
| `anvilos-core:workflow-health` | "Run the workflow-health workflow" | Checks existing workflow state and evidence for drift or incomplete gates |
| `anvilos-engineering:architecture-review` | "Run architecture-review on the new billing service" | Independent review of boundaries, data flow, risk and decision quality |
| `anvilos-engineering:fullstack-integration` | "Run fullstack-integration for the orders module" | Maps and verifies frontend-to-backend wiring |
| `anvilos-integrations:integration-readiness` | "Run integration-readiness for Supabase" | Reviews a proposed integration's prerequisites and safe implementation |
| `anvilos-operations:incident-triage` | "Run incident-triage: checkout latency spike" | Structures incident information and coordinates safe triage |
| `anvilos-quality:privacy-security-gate` | "Run the privacy-security-gate for the export feature" | Privacy and security risk review before a sensitive feature or release |
| `anvilos-quality:quality-gate` | "Run the quality-gate workflow on this branch" | Risk-based review of implementation evidence: pass, conditional pass or blocked |
| `anvilos-seo:seo-site-audit` | "Run seo-site-audit on ./crawl-export" | Evidence-based site SEO analysis with conditional specialists |
| `anvilos-seo:seo-page-review` | "Run seo-page-review for /pricing" | Focused technical, content, schema and UX review of one page |

The orchestrator records a workflow's outputs as evidence produced by the agents that ran.

---

## 8. Plugins one by one

**How to call a skill:**
- **Let Claude pick it:** skills activate automatically when a request matches their description.
- **Name it:** "use the `anvilos-quality:threat-modeling` skill to…".
- **Type it:** `/anvilos-quality:threat-modeling`.

**How to call an agent:** the orchestrator delegates to agents with a task contract. You can also ask directly: "have the `anvilos-quality:code-reviewer` agent review my changes".

★ marks the 16 agents the orchestrator routes to by default. Since 0.4.0 every agent has a full contract and least-privilege tools.

### 8.1 anvilos-core: orchestration, method, recovery

**Purpose:** the Full Delivery Orchestrator, its engine, and the core development method.

| Skill | Example | Result |
|---|---|---|
| `delivery-orchestrator` | "Deliver the CSV export feature with Anvilos" | The full governed loop (§4) |
| `anvilos` (router) | "use anvilos" · "anvilos help" · "use anvilos to add SSO" | The entry point for plain words. With no task, it checks for an active delivery and offers resume or the command menu. With a task, it classifies the work, runs `registry route`, and hands substantial work to `delivery-orchestrator` |
| `change-impact-analysis` | "What breaks if I rename `Order.total`?" | Engine impact facts plus compatibility analysis; a change request if scope changes |
| `delivery-retrospective` | "Run the retrospective for shipping-total" | Evidence-backed Q10; policy changes listed only as proposals |
| `workflow-resume` | "We crashed mid-delivery; pick it up" | Reconcile-first resume |
| `anvilos-status` | "Where are we?" | A plain summary of the engine state |
| `challenge-mode` | "Run this 3-hour prediction challenge, target 0.8" | A timed challenge: deadline clock, fingerprinted scores, submission check and honesty guard, with only the scope gate (§9) |
| `parallel-agent-work` | "Split the frontend and backend work across agents" | Ownership rules, batches and worktree isolation |
| `engineering-methods`, `minimal-complete-change` | "Debug this flaky test" | `engineering-methods` is one fallback skill for brainstorming, writing and executing plans, subagent-driven development, systematic debugging, TDD, finishing a branch and worktrees. When an equivalent such as *superpowers* is installed, the registry uses that instead (0.6.0 replaced the 8 separate bundled copies) |
| Authoring (`skill-authoring`, `agent-authoring`, `plugin-authoring`, `workflow-authoring`) | "Create a new Anvilos skill for GraphQL schema review" | Templates and rules for extending Anvilos |

**Agents:**
- `delivery-lead` ★: workstream planning and synthesis.
- `workflow-planner` ★: turns requirements into a task array.
- `codebase-scout` ★: read-only reconnaissance.
- `plan-reviewer` ★: independent plan review.
- `workflow-state-auditor` ★: recovery audits.
- `context-curator` ★: proposes durable project knowledge.

**Hooks (automatic):**
- SessionStart shows the active delivery.
- SubagentStart gives each agent a short contract.
- The PreToolUse guard asks before sensitive commands.

### 8.2 anvilos-engineering: product, architecture, design, build

| Skill | Example | Result |
|---|---|---|
| `product-discovery`, `requirements-engineering` | "Define requirements for guest checkout" | Testable requirements and acceptance criteria |
| `architecture-planning` | "Design the architecture for multi-tenant billing" | Options, trade-offs and ADRs (`templates/adr.md`) |
| `api-contract-design`, `data-contract-engineering` | "Design the REST contract for orders" | Request and response schemas, versioning, errors |
| `database-engineering` | "Model subscriptions and invoices" | Schema, constraints, indexes, migration plan |
| `frontend-engineering`, `design-system-engineering` | "Build the settings page with our components" | UI that follows your tokens and components, with every state handled |
| `backend-engineering` | "Implement the refund endpoint" | Domain logic, validation, persistence, tests |
| `fullstack-wiring`, `form-and-workflow-engineering` | "Wire the order form to the API" | End-to-end flows with real persistence |
| `plan-canvas` | "Show me the delivery board" / "Mock up two onboarding options" | Board (publishable as a private artifact) or mockups that feed the design gate |
| `claude-design-handoff` | "Build the screens from this Claude Design canvas: https://claude.ai/artifact/…" | Snapshot, inventory, tokens, component map, data needs, one task per screen, design gate, fidelity reviews; later `check` for canvas changes |
| `application-audit` | "Audit this app's routes and permissions" | An evidence-backed inventory |
| `documentation-handoff` | "Write the handoff docs" | Setup, architecture and operating docs |

**Agents:**
- `product-analyst` ★, `system-architect` ★
- `backend-engineer` ★, `frontend-engineer` ★, `fullstack-wiring-engineer` ★
- also `api-architect`, `database-architect`, `design-system-engineer`, `integration-engineer`, `ux-design-reviewer`

### 8.3 anvilos-quality: proof and risk

| Skill | Example | Result |
|---|---|---|
| `testing-qa` | "Write and run tests for the discount rules" | Executed tests recorded as evidence (`templates/test-plan.md`); also test infrastructure, fixtures, CI wiring and flaky tests |
| `code-review`, `regression-analysis` | "Review T-002 for regressions" | Findings with severities |
| `security-engineering`, `threat-modeling` | "Threat-model the file upload feature" | Trust boundaries, threats, mitigations (`templates/threat-model.md`) |
| `dependency-supply-chain` | "Check our dependencies for risk" | Vulnerability, license and lockfile review |
| `privacy-data-governance` | "Review PII handling in exports" | Data classification, retention and access issues |
| `performance-engineering`, `reliability-review` | "Why is the dashboard slow?" | Measurements before conclusions |
| `accessibility-audit` | "Audit the checkout for accessibility" | WCAG-oriented findings; feeds the accessibility gate |
| `release-quality-gates` | "Are we ready to release?" | Gate status from evidence |

**Agents:**
- `code-reviewer` ★, `security-reviewer` ★, `qa-architect` ★, `test-engineer` ★
- also `threat-modeler`, `performance-engineer`, `accessibility-reviewer`, `privacy-reviewer`, `supply-chain-auditor`

### 8.4 anvilos-operations: release and run

| Skill | Example | Result |
|---|---|---|
| `release-management` | "Prepare the 1.4 release plan" | Release checklist (`templates/release-checklist.md`), deployment with progressive rollout, rollback, smoke checks |
| `database-migrations` | "Plan the users-table split migration" | Backup, verified restore, forward recovery; never assumes reversibility |
| `environment-configuration`, `cloud-devops` | "Set up staging env config" | Configuration without exposing secrets |
| `observability-operations` | "What should we monitor for checkout?" | Signals, alerts, dashboards |
| `incident-response`, `maintenance-operations` | "Write the postmortem" | Postmortem (`templates/incident-postmortem.md`) |

**Agents:**
- `release-manager` ★
- also `devops-engineer`, `sre-reviewer`, `incident-commander`, `migration-reviewer`, `documentation-specialist`

### 8.5 anvilos-integrations: external systems, safely

| Skill | Example | Result |
|---|---|---|
| `tool-discovery`, `mcp-integration` | "Which MCP tools can we use for Linear?" | What is actually installed and its scopes |
| `managed-agents-export` | "Export security-reviewer as a Managed Agent" | `ant apply` files for the agent (model, effort, limited toolset, skills, environment); you review and apply them. Files only |
| `integration-engineering`, `webhook-engineering` | "Integrate Stripe webhooks with signature checks" | Adapter design, retries, idempotency, tests |
| `github-integration`, `vercel-integration`, `supabase-integration` | "Set up preview deploys on Vercel" | Provider-specific guidance; external writes only with your approval |
| `browser-automation`, `integration-testing` | "Write an end-to-end test with Playwright" | Browser tests where Playwright is available |

**Agents:** `mcp-architect`, `github-integration-engineer`, `vercel-integration-specialist`, `supabase-integration-specialist`, `browser-automation-specialist`, `provider-contract-reviewer`.

`extensions/` has setup notes for optional integrations: analytics, context7, figma, github, linear, playwright, search-console, sentry, supabase, vercel. Nothing is installed automatically.

### 8.6 anvilos-seo: search visibility

The `seo` router skill picks among 21 specialists, such as `seo-technical`, `seo-schema`, `seo-content`, `seo-local`, `seo-international` and `seo-geo` (AI-search readiness).

**Example:** "Use the anvilos-seo skills to review structured data on our product pages."

**Local helper scripts** need Python 3.10+. They read local files and never fetch URLs:

```bash
python plugins/anvilos-seo/scripts/meta_audit.py page.html        # title, description, canonical, H1, lang, viewport, meta robots
python plugins/anvilos-seo/scripts/jsonld_audit.py page.html      # JSON-LD extraction and syntax check
python plugins/anvilos-seo/scripts/robots_audit.py robots.txt     # user-agent groups and directives
python plugins/anvilos-seo/scripts/sitemap_audit.py sitemap.xml   # sitemap validation
python plugins/anvilos-seo/scripts/hreflang_audit.py page.html    # hreflang codes, duplicates, x-default, self-reference
python plugins/anvilos-seo/scripts/link_extract.py page.html --base https://example.com   # links and anchors (--base is required)
python plugins/anvilos-seo/scripts/gsc_csv_summary.py export.csv --dimension query   # Search Console CSV summary (query or page)
python plugins/anvilos-seo/scripts/url_safety.py https://example.com   # DNS/IP preflight only, no fetch
```

**Agents:** `seo-lead` (coordinator) and 11 category specialists. Since 0.4.2 each one names the exact scripts it runs and is instructed to use Bash only for those local, read-only scripts.

### 8.7 anvilos-domain-packs: optional domain expertise

| Skill | Example |
|---|---|
| `ecommerce-engineering` | "Add bundle pricing and stock reservation" |
| `crm-cms-engineering` | "Model leads and pipeline stages" |
| `ai-engineering` | "Add an LLM triage agent with evals" |
| `mobile-engineering` | "Offline sync for the mobile app" |
| `data-engineering-analytics` | "Build the orders analytics pipeline" |
| `growth-marketing-engineering` | "Instrument the signup funnel" |
| `game-development` | "Implement a deterministic game loop" |
| `multi-tenant-saas-engineering` | "Tenant isolation for our SaaS" |
| `product-management` | "Write the PRD for referrals" |

**Agents:** `ecommerce-architect`, `crm-cms-specialist`, `ai-agent-architect`, `mobile-engineer`, `data-engineer`, `growth-engineer`, `game-systems-engineer`, `saas-tenant-architect`.

---

## 9. Recipes

**Feature on an existing app (standard size)**
- Run `/anvilos-core:delivery <feature>`.
- Expect three approvals: **scope**, **implementation readiness** and **release**.
- Q01–Q07 are written as reports (`report render qNN`, human sections completed), and Q09 too if data is involved.

**New product (large)**
- Run `/anvilos-core:plan <product>` first.
- Expect five gates: scope, architecture, design (mockups via `/anvilos-engineering:canvas`), implementation and release.
- Then run `/anvilos-core:delivery <id>` to build.

**Hand off a Claude Design canvas**

*The governed route* (Claude Code with the artifacts tools, and a canvas you own):
1. Run `/anvilos-engineering:design-handoff https://claude.ai/artifact/<canvas>`. Add `--screens Main,Calendar` for a subset.
2. Claude confirms scope, joins or starts a delivery, and snapshots the canvas: `list_files`, then `read_file` with `paths`, then `manifest.json`.
3. Claude runs `design import`, which verifies every sha256 and adds the design gate, then `design inventory` and `design tokens --format css|json|tailwind`.
4. You review:
   - the screens, with their `#artboard-` links;
   - the **component map**: each design-system component marked exists, adapt or build new;
   - the **data needs**, which become requirements, with backend tasks routed to the backend agents.

   Then approve the design in your own words.
5. The tasks: tokens, then components, then one screen task each, linked with `design link`. Every handed-off screen needs a linked task, so hand off only the screens you'll build. Sample content goes only to `fixtures/design/`.
6. After each screen is built, `design checklist <screen> --write` produces the checklist. Screenshots are taken with Playwright when available, and `ux-design-reviewer` reviews side by side. The `design-fidelity` gate blocks release until every screen has a fresh, independent review.
7. Later, run `/anvilos-engineering:design-handoff check`; resume and status also offer it. `design diff` sorts changes as added, removed, layout, style, token or copy.
   - A changed screen makes the design approval stale and blocks its tasks. A change to a screen's size, page/fixed setting or interactive flag counts as a layout change. A new screen order or a renamed screen is reported for information only.
   - Add the change request from the draft (`cr add --input …/reports/design-cr-draft.json`; it names the snapshot), approve it, then `design accept <NNN> --cr CR-…`, re-approve the design, and re-review the screen. Only the latest check can be accepted.
   - Or keep the current design with `design decline <NNN> --statement "…"`.

*The manual route* (no artifacts tools, or a canvas you don't own):
1. Put the canvas files in the snapshot layout: `project/canvas.json`, the `*.dc.html` screens, and `project/ds/<folder>/tokens.json`.
2. Write `manifest.json` by hand.
3. Run `design import <folder> --unverified`. Every report then says "unverified".
4. Use the same `design` commands afterwards.
5. With no files at all, use `/anvilos-engineering:canvas` (plan-canvas mode B) with screenshots and a hand-written checklist.

**Database migration**
- Classify with `--type database-migration` and `--layers db`. Q09 recovery becomes mandatory, and the report states that destructive migrations aren't assumed reversible.
- Each environment needs its own approval: `approve --op migration --target staging`, and separately `--target production`.
- The guard asks before `supabase db push`, `prisma migrate deploy` and similar.

**Scope change mid-delivery**
- Use `/anvilos-core:impact <change>`, which drafts a change request (`cr add`), then approve it in your own words (`cr approve`).
- The scope version goes up, and earlier answers and approvals go **stale**.
- Refresh Q01/Q02 and re-approve the scope (and implementation) gates.

**Interrupted session**
- Run `/anvilos-core:resume`.
- `recover reconcile` reports interrupted tasks, stale evidence, moved HEAD and unowned changes, and nothing is re-run.

**Parallel agents**
- `task plan` shows batches. Tasks whose owned paths overlap can't run together unless both start with `--isolation worktree`.
- Empty owned paths count as "everything".

**Budget limit reached**
- Exit code 3 means the delivery is **paused**.
- Raise `budgets` in `.anvilos/config.json` or reduce scope, then `delivery resume`.

**What did this delivery really cost? (0.6.0)**
- `anvilos budget meter` reads the token usage Claude Code logged for this project (subagents included) and prices it: tokens per model and per agent, cache hit rate, and an API list-price equivalent cost. It never reads message text.
- `anvilos budget meter --record` stores the numbers in the delivery; token and cost limits then use them instead of estimates, and the retrospective (Q10) shows the costliest agents.
- Prices live in `plugins/anvilos-core/engine/data/pricing.json` with an `asOf` date; check them against the pricing page before quoting costs.

**Client sign-off**
- `accept --client --statement "<the client's words>"`. This is recorded separately from engineering completion and release readiness.

**Skipping a phase on purpose**
- `delivery phase 03-architecture --status skipped --reason "Existing service boundaries unchanged"`.

**Coming from v0.1.0**
- `delivery import-workflow <old-id> --as <new-id> --type … --size …`. The original file is untouched, and old approvals must be re-confirmed.

**CI usage**
- Run `npm run validate` and `npm test` in the Anvilos repo.
- In an app, run `anvilos status --json` or `anvilos quality readiness --json` to inspect delivery state.
- The engine never deploys.

**Run a timed challenge** (a prediction, algorithmic or build-a-system competition with a deadline and a score)

Challenge mode is a lighter delivery for when the clock matters: one approval (scope), no architecture, design or release stops, and a deadline clock. It is for challenges such as a HackerRank Orchestrate problem. It never uploads anything and never fetches the problem or its data; you do both, Anvilos prepares and checks the files.

1. **Start it:** `/anvilos-core:challenge A 3-hour prediction challenge, accuracy, target 0.8`. Claude asks you to confirm the kind, deadline, metric, target, sample file, output file and any off-limits files, then runs (anvilos is the alias from §2.6):

   ```
   anvilos challenge start "Churn cup" --deadline +3h --kind prediction --metric accuracy --direction max --target 0.8 \
     --sample data/sample.csv --output out/pred.csv --hidden grader/labels.csv --test-data data/test.csv
   ```

   - `--kind` is `prediction` (a predictions file scored on a hidden set), `algorithmic` (a program judged by hidden tests) or `system` (an app or agent judged on a rubric or demo).
   - `--deadline` takes an ISO time or `+3h` / `+90m`; an ISO time without an offset is local time. It must be in the future. `--direction` is `max` or `min`.
   - `--metric` is the name your scoring command prints. A `prediction` challenge needs it; `algorithmic` defaults to `passed`; a `system` challenge can do without (manual scores).
   - `--hidden` lists answer keys, test labels and grader files the solution must never read; `--expected` lists expected-output files; `--test-data` lists test inputs that must not be trained on.
2. **Approve the scope** in your own words (`approve scope --statement "…"`). The clock is already running; `challenge submit` refuses until scope is approved.
3. **Add the solution task.** Claude records the work as a task, so scores and the submission link to it and the report's Approach section lists it:

   ```
   anvilos task add --input - <<< '{"title":"Churn model","owner":"anvilos-engineering:backend-engineer","kind":"implementation","ownedPaths":["src/**","out/**"],"requirements":["REQ-001"],"acceptance":["A checked submission before the deadline"],"verification":["python score.py"]}'
   ```

   The first task is `T-001`; that is the id the `--task T-001` flags below pass.
4. **Watch the clock.** `anvilos status --brief` (or `challenge status`) shows the time left and the phase: **explore** (under 50% of the time used), **converge** (50-80%), **secure** (80-95%) and **submit-now** (95% and over); then **over**. In the secure phase Claude stops exploring and makes sure a checked submission exists. Past the deadline it shows `deadline passed <time> (Xh ago)`; a submission whose file has changed since shows as `S-001 (file changed since)` and no longer counts.
5. **Score loop.** Claude builds a baseline first and submits it early, then changes one thing at a time:
   - `anvilos score run --task T-001 -- python score.py` runs your scoring command and reads `accuracy = 0.79` from its output (`--pattern` for other formats). The score is recorded with a fingerprint of the whole project and the sha256 of the output file, so it is only valid for those exact files.
   - `anvilos score list` shows every score and marks the best against the target.
   - A `system` challenge has no scoring command: `anvilos score record --value 8 --of 10 --note "rubric self-check"`. Manual scores rank as best only in `system` challenges.
6. **Check the format.** `anvilos submission check out/pred.csv --sample data/sample.csv` checks a CSV against the sample: UTF-8, same header, same row count, same ID set, no empty cells, numeric columns still numeric. Exit 0 conforms; exit 2 lists the problems, grouped by type with a count and the first rows (`empty cells in 200000 rows, e.g. rows 2, 3, 4`).
7. **Honesty guard.** `anvilos challenge guard` scans the solution's source files (code files, build files such as a Makefile, and scripts with a shebang; not logs, YAML or HTML) for shortcuts:
   - **Blocks:** reading a hidden file, importing a hidden module, or hardcoding expected outputs (10 or more consecutive values of the sample's target column, an expected file or a hidden CSV/text file, or a whole expected file pasted in).
   - **Warnings:** a long literal list of label-like values, a lookup of test inputs to fixed outputs, test data flowing into `fit`, and any source file it could not read (over 1 MB or binary). Notebooks are scanned by their code cells, outputs stripped, up to 64 MB.
   - It is a heuristic, not proof: it can miss a determined shortcut and it can flag honest code. A clean scan does not prove honesty.
   - Fix the cause of a block. If you decide a finding is a false alarm, tell Claude in your words and it runs `anvilos challenge waive G-1a2b3c4d --statement "<your words>"`. A waiver covers one finding and lapses when that file changes. A blanket waiver is refused.
8. **Submit.** `anvilos challenge submit out/pred.csv --task T-001` prepares the final file and never uploads it. It accepts only the configured `--output` file. It refuses until scope is approved, while a block is unwaived, or when no score run matches the current files. It then checks by kind:
   - **prediction:** runs the submission check against the sample, and the file must be the exact output the score run hashed (an edit after scoring is refused);
   - **algorithmic:** needs a score run that matches the current files;
   - **system:** needs a manual score recorded since the last file change.
   It prints e.g. `Submitted S-001 (score 0.81, best 0.83 from EV-004)` and the score's recorded command, and notes a score run that did not write the output file. Submitting a safer attempt that is not the best is your call; Claude says so plainly.
9. **Report.** `anvilos challenge report` writes `reports/challenge.md` in the delivery folder: settings, score timeline (with each score's command), attempts dropped, guard findings and waivers, the submission and the time used. You upload the file yourself.

If you get extra time, say so in your words and Claude records it with `challenge deadline <time> --statement "…"`. Past the deadline everything still works and every output says the deadline passed. `delivery complete` works without the Q10 retrospective. The playbook is [workflows/challenge.md](workflows/challenge.md).

---

## 10. Troubleshooting

| Symptom | Meaning / fix |
|---|---|
| Exit code **2** with "cannot approve …" | A gate prerequisite is missing; the message lists it, so satisfy it rather than overriding |
| "cannot complete without passing, current evidence: missing / failed / stale" | Run the verification with `evidence run --task <id> -- <cmd>` **after** your last change |
| "independent review required" | The review was recorded by the task owner, or none exists. Have a different agent review |
| "… stale (reviewed files changed since)" | The code changed after the review or build; re-review or re-run |
| Release gate shows **stale** | Files changed after release approval; re-check readiness and approve again |
| Exit code **3** / "delivery paused" | A budget limit was reached (see §9) |
| "delivery is locked …" | Another engine process holds the lock. It waits up to 15 s (`ANVILOS_LOCK_WAIT_MS`); a lock older than 10 minutes is broken automatically |
| "owner '…' is not an available agent" | The task owner isn't installed. Use `registry route <intent>` to pick an available one |
| "deliveryId … does not match its folder" | A copied or edited `delivery.json`. Fix the id or move the folder; the engine won't overwrite anything |
| `install --apply` says "Claude CLI not found" | Fixed in 0.2.0 (Windows `.cmd` shims). Make sure `claude --version` works in the same shell |
| Windows: arguments with `& \| < > ^ % ! "` refused by `evidence run` for npm/npx | Deliberate (no shell injection). Call the underlying `node script.js` directly |
| Node 26: `node --test some-folder/` fails | Node 26 needs file paths or globs, not a folder. Anvilos itself uses `scripts/run-tests.mjs` |
| A secret scanner flags a test fixture | Build fake tokens at runtime (see `anvilos-tests/engine/review-fixes.test.mjs`) |

---

## 11. Known limitations

- **Live model-behaviour evaluations haven't been run.** The 17 automated scenarios prove the engine's rules; whether Claude follows the skill perfectly depends on the model. Scripts are in `evals/orchestration/live/`.
- **Approval records are an audit trail, not authentication.**
- **Claude Design handoff limits:**
  - reading a canvas needs Claude's artifacts tools and only works for the canvas owner (otherwise use the manual route);
  - fidelity is proven by a checklist plus review, not pixel comparison;
  - the real-canvas check covered import, inventory, tokens and diff; the model-side live script 16 hasn't been run.
- **Tested on Windows (locally) and Linux (CI).** macOS is untested.
- **The GitHub marketplace route** (§2.3) is untested.
- **The challenge honesty guard is a heuristic, not proof.** It can be evaded and can flag honest code. Live script 17 for challenge mode hasn't been run.
- **Impact analysis uses text matching**, not a call graph.
- **Token and cost limits are only as current as the last `budget meter --record`.** Before that they use estimates.
- **The settings panel** (`anvilos-settings`) needs a Claude Code build with function-hook plugins. It was loaded live on 2.1.346 only, and older builds don't load it; `/anvilos-core:settings` works everywhere. It also needs `anvilos-core` switched on: with core installed but off, Claude Code skips the panel without a message (checked live on 2.1.346).
- **Commands in other plugins reach the engine through `anvilos-core` skills.** The one exception is the `anvilos-settings` panel, which may call only the engine's `config` command, as a test enforces. Install `anvilos-core` with any other Anvilos plugin.
- **The SessionStart hook output format is inherited from v0.1.0.** It hasn't been verified live that the brief reaches the model at session start.
- **Roadmap items P3–P5 are not implemented:** production automation, model routing, enterprise features.

More: [ORCHESTRATOR.md](ORCHESTRATOR.md) (architecture), [DELIVERY-CONTRACT.md](DELIVERY-CONTRACT.md), the canonical [CLI reference](../../plugins/anvilos-core/skills/delivery-orchestrator/references/cli.md), [VALIDATION-REPORT.md](VALIDATION-REPORT.md), [CAPABILITY-AUDIT.md](CAPABILITY-AUDIT.md).

---

## Appendix: complete skill and agent catalog

Generated from the capability registry. Every agent has a full contract and least-privilege tools; one without would be marked "(incomplete contract)".

<!-- anvilos:catalog:start (generated by npm run docs:catalog; do not edit by hand) -->

### anvilos-core

**Skills (15)**

| Skill | What it is for |
|---|---|
| `agent-authoring` | Writes or revises an Anvilos agent: bounded role, the 14-section contract, least-privilege tools, model and effort. Use when creating or… |
| `anvilos` | Anvilos entry point, router and guide. Use when the user says "use anvilos", "with anvilos", "run anvilos", "anvilos help", "start… |
| `anvilos-settings` | Walks the user through Anvilos settings with selection menus: presets, autonomy, gates per job size, budgets (token and cost limits too)… |
| `anvilos-status` | Shows where Anvilos deliveries stand: phase, gates, contract gaps, tasks, readiness, risks, budget, next actions. Use for… |
| `challenge-mode` | Runs a timed challenge (prediction, algorithmic or build-a-system) with a deadline clock, fingerprinted scores, a submission check and an… |
| `change-impact-analysis` | Answers Q03, "what will be affected?": files, APIs, data, permissions, tests and docs a change touches, with regression risks from engine… |
| `delivery-orchestrator` | Full Delivery Orchestrator: runs multi-step delivery through the ten-question contract with the engine recording scope, tasks, approvals,… |
| `delivery-retrospective` | Answers Q10, "how can the next delivery be better?": analyses retries, failed evidence, budget, scope changes and review findings into… |
| `engineering-methods` | Stand-alone fallback for core engineering methods (brainstorming, writing and executing plans, subagent-driven development, systematic… |
| `minimal-complete-change` | Chooses the smallest change that fully solves the problem (tested, documented, safe) and records deliberate shortcuts as debt with an… |
| `parallel-agent-work` | Runs agents concurrently without collisions: explicit dependencies, non-overlapping owned paths, engine task batches, worktrees for… |
| `plugin-authoring` | Builds or changes an Anvilos plugin: plugin.json, folder layout, marketplace entry, version fields in step, and validation. Use when… |
| `skill-authoring` | Writes or revises an Anvilos skill: a precise trigger description, the 9-section standard, real engine commands across plugin boundaries,… |
| `workflow-authoring` | Designs Anvilos workflows as portable Markdown playbooks and native dynamic workflow modules (*.js with export const meta). Use when… |
| `workflow-resume` | Resumes an interrupted Anvilos delivery by reconciling recorded state with the repository and continuing from the earliest invalid point.… |

**Agents (6)**

| Agent | Model | Effort | Tools | What it does |
|---|---|---|---|---|
| `codebase-scout` | haiku | low | Read, Grep, Glob | Read-only investigator: maps architecture, entry points, modules, data flows, conventions and the files relevant to a… |
| `context-curator` | haiku | low | Read, Grep, Glob | Distils durable project knowledge (architecture notes, conventions, decisions) into concise proposals without copying… |
| `delivery-lead` | sonnet | high | Read, Grep, Glob | Sub-coordinator for one bounded workstream of an Anvilos delivery: sequences its tasks, checks integration points and… |
| `plan-reviewer` | sonnet | high | Read, Grep, Glob | Independent, read-only reviewer of delivery plans: completeness, sequencing, ownership, traceability, verification and… |
| `workflow-planner` | sonnet | medium | Read, Grep, Glob | Turns approved requirements into a dependency-aware, verifiable task plan (owners, owned paths, verification) ready to… |
| `workflow-state-auditor` | haiku | low | Read, Grep, Glob, Bash | Audits recorded Anvilos delivery state against the repository and evidence (interrupted tasks, stale evidence, unowned… |

### anvilos-engineering

**Skills (15)**

| Skill | What it is for |
|---|---|
| `api-contract-design` | Designs API contracts before code: resources, request/response shapes, errors, auth, versioning, pagination, idempotency, contract tests.… |
| `application-audit` | Assesses an existing app before changing it: stack, build/test/deploy, risk hotspots, test gaps, security and debt, as an evidence-backed… |
| `architecture-planning` | Designs system or feature structure: components, boundaries, data and integration flows, trade-offs, recorded as architecture notes and… |
| `backend-engineering` | Implements server-side behaviour: handlers, business logic, persistence, jobs and integrations, with boundary validation, explicit errors,… |
| `claude-design-handoff` | Turns a Claude Design canvas (claude.ai/artifact link) into code via a governed delivery: snapshot, screen inventory, tokens, component… |
| `data-contract-engineering` | Keeps data crossing boundaries (payloads, events, files, shared types) typed, validated and versioned with compatibility checks. Use when… |
| `database-engineering` | Designs data models and queries: keys, constraints, indexes, transactions and query performance, handing schema changes to safe… |
| `design-system-engineering` | Builds and governs the design system: semantic tokens, theming and dark mode, reusable components and usage rules, including Claude Design… |
| `documentation-handoff` | Writes docs for a named audience that match what the code does (setup, usage, API, architecture, runbooks, handoff) with every command… |
| `form-and-workflow-engineering` | Builds forms and multi-step flows: client and server validation, error messages, save and resume, per-step permissions, state transitions,… |
| `frontend-engineering` | Builds UI: components, state and data loading, loading/empty/error states, accessibility, responsiveness and performance on the project's… |
| `fullstack-wiring` | Connects screens, forms, APIs, persistence and permissions end to end, removing mocks and dead controls and proving flows with real data.… |
| `plan-canvas` | Visual planning layer: the read-only delivery board rendered from the engine (requirements, tasks, gates, risks, evidence) and annotatable… |
| `product-discovery` | Frames a product problem before building: who has it, today's workaround, the success outcome, riskiest assumptions and the cheapest test,… |
| `requirements-engineering` | Turns a request into testable requirements (actors, flows, rules, acceptance criteria, non-functional needs, scope boundaries) recorded… |

**Agents (10)**

| Agent | Model | Effort | Tools | What it does |
|---|---|---|---|---|
| `api-architect` | sonnet | high | Read, Grep, Glob | Reviews API resources, request/response contracts, compatibility, validation, and errors. |
| `backend-engineer` | sonnet | high | Read, Grep, Glob, Edit, Write, Bash | Implements scoped backend functionality (domain logic, persistence, validation, APIs) within owned paths, test-first,… |
| `database-architect` | sonnet | high | Read, Grep, Glob | Reviews data models, constraints, indexes, migrations, transactions, and integrity. |
| `design-system-engineer` | sonnet | high | Read, Grep, Glob, Write, Edit, Bash | Implements shared tokens/primitives within existing design system boundaries. |
| `frontend-engineer` | sonnet | high | Read, Grep, Glob, Edit, Write, Bash | Implements scoped frontend work following project patterns and the approved design (all UI states, accessibility)… |
| `fullstack-wiring-engineer` | sonnet | high | Read, Grep, Glob, Edit, Write, Bash | Connects screens, forms, APIs, persistence and workflows end to end within owned paths, removing mocks and dead… |
| `integration-engineer` | sonnet | high | Read, Grep, Glob, Write, Edit, Bash | Connects internal modules and external providers using explicit contracts and failure handling. |
| `product-analyst` | haiku | medium | Read, Grep, Glob | Clarifies users, business outcomes, workflows and testable requirements with acceptance criteria (Q01/Q02) for the… |
| `system-architect` | opus | xhigh | Read, Grep, Glob | Designs and reviews system boundaries, data flow, APIs, dependencies, security and resilience trade-offs, and drafts… |
| `ux-design-reviewer` | sonnet | high | Read, Grep, Glob | Read-only reviewer for UX clarity, consistency, responsive behavior, and interaction coverage. |

### anvilos-quality

**Skills (11)**

| Skill | What it is for |
|---|---|
| `accessibility-audit` | Audits and fixes accessibility against WCAG 2.2 AA (semantics, keyboard and focus, contrast, forms, motion) with automated and manual… |
| `code-review` | Independent review of a change against its task: correctness, regressions, security, data integrity and maintainability, with calibrated… |
| `dependency-supply-chain` | Reviews dependencies and build inputs: vulnerabilities, licences, pinning and lockfiles, provenance and update risk. Use when adding or… |
| `performance-engineering` | Measures before optimising: budget, reproducible baseline, profile the real bottleneck, fix the biggest cost, re-measure. Use when… |
| `privacy-data-governance` | Maps the personal data a change collects, logs or shares and checks purpose, minimisation, consent, access, retention, deletion and… |
| `regression-analysis` | Works out what a change could break beyond its task (callers, shared modules, data, contracts, config) and which tests prove it still… |
| `release-quality-gates` | Decides release readiness from the quality gates: what each gate needs, blocking versus warning, and clearing blockers without weakening… |
| `reliability-review` | Reviews behaviour under failure: timeouts, retries, idempotency, overload, partial failure, data integrity and recovery against… |
| `security-engineering` | Reviews and hardens application security (authn, authz, input handling, secrets, sessions, data exposure) with findings recorded as… |
| `testing-qa` | Plans risk-based testing and builds the test infrastructure: the right layer per risk, deterministic tests, fixtures, isolated data, e2e… |
| `threat-modeling` | Models how a system could be attacked: assets, trust boundaries, data flows, STRIDE threats and abuse cases, turned into mitigations and… |

**Agents (9)**

| Agent | Model | Effort | Tools | What it does |
|---|---|---|---|---|
| `accessibility-reviewer` | sonnet | high | Read, Grep, Glob, Bash | Audits semantic accessibility, keyboard behavior, focus, contrast, and responsive use. |
| `code-reviewer` | sonnet | high | Read, Grep, Glob | Independent, read-only code reviewer: correctness, regressions, security, maintainability and plan compliance, with… |
| `performance-engineer` | sonnet | high | Read, Grep, Glob, Bash | Profiles and reviews performance and scalability with measurement-based recommendations. |
| `privacy-reviewer` | sonnet | high | Read, Grep, Glob | Reviews data lifecycle, minimization, retention, access, and sensitive logging. |
| `qa-architect` | sonnet | high | Read, Grep, Glob, Bash | Designs the risk-based verification strategy (Q07) mapping requirements to tests, and checks executed evidence for gaps. |
| `security-reviewer` | opus | xhigh | Read, Grep, Glob | Independent, read-only application security reviewer: auth, authorization, input validation, injection, secrets, data… |
| `supply-chain-auditor` | sonnet | high | Read, Grep, Glob, Bash | Reviews dependencies, license exposure, lockfiles, build scripts, and provenance. |
| `test-engineer` | sonnet | high | Read, Grep, Glob, Edit, Write, Bash | Writes and runs scoped automated tests within owned paths (unit, integration, e2e, regression) and returns… |
| `threat-modeler` | opus | xhigh | Read, Grep, Glob | Maps assets, actors, trust boundaries, abuse cases, controls, and residual risk. |

### anvilos-operations

**Skills (7)**

| Skill | What it is for |
|---|---|
| `cloud-devops` | Builds CI/CD, containers and infrastructure-as-code that are reproducible, least-privilege and reversible, validated by lint, plan or… |
| `database-migrations` | Plans and runs schema and data migrations safely: expand/contract steps, backfills, lock risks, verified backups, rollback or forward… |
| `environment-configuration` | Keeps runtime config correct per environment: a typed schema validated at start-up, secrets from a store and never committed or logged,… |
| `incident-response` | Runs an incident from detection to postmortem: severity, timeline, containment options with risks (the user approves production actions),… |
| `maintenance-operations` | Keeps a running system healthy: dependency and runtime upgrades, certificate and secret expiry, retention and cleanup, capacity, debt… |
| `observability-operations` | Makes systems observable: structured logs, metrics, traces, health checks, dashboards, SLOs and actionable alerts. Use for a service that… |
| `release-management` | Plans and runs releases: scope, versioning, notes, readiness (rollback, monitoring, backups), go/no-go, then promotion, progressive… |

**Agents (6)**

| Agent | Model | Effort | Tools | What it does |
|---|---|---|---|---|
| `devops-engineer` | sonnet | high | Read, Grep, Glob, Write, Edit, Bash | Implements scoped CI/CD and environment automation with explicit production safeguards. |
| `documentation-specialist` | haiku | medium | Read, Grep, Glob, Write, Edit | Produces accurate technical, operational, and user-facing documentation. |
| `incident-commander` | sonnet | high | Read, Grep, Glob, Bash | Coordinates incident triage, roles, timeline, containment, recovery, and postmortem. |
| `migration-reviewer` | sonnet | high | Read, Grep, Glob | Read-only reviewer for schema/data migration safety, compatibility, lock and rollback risks. |
| `release-manager` | sonnet | medium | Read, Grep, Glob, Bash | Prepares release readiness: collects evidence, checks migrations, rollback/forward-recovery, monitoring and approvals,… |
| `sre-reviewer` | sonnet | high | Read, Grep, Glob | Read-only reviewer for SLOs, failure modes, observability, capacity, and recoverability. |

### anvilos-integrations

**Skills (10)**

| Skill | What it is for |
|---|---|
| `browser-automation` | Drives a real browser against the user's own app on a local or approved test environment: stable journeys, role-based selectors, seeded… |
| `github-integration` | Builds GitHub automation safely: least-privilege Actions with SHA-pinned actions, minimal-scope apps and tokens, verified webhooks,… |
| `integration-engineering` | Designs and builds integrations between systems and with third-party SaaS APIs: sync or async patterns, boundary contracts, sandbox-first… |
| `integration-testing` | Tests boundaries with databases, queues and providers: real local dependencies where cheap, contract-checked fakes, sandboxes, and every… |
| `managed-agents-export` | Exports Anvilos agents and their skills as Claude Managed Agents files for `ant apply`: model and effort mapped, toolset limited to the… |
| `mcp-integration` | Integrates MCP servers safely: discover what is configured, choose servers and scopes, least-privilege credentials, tool output as… |
| `supabase-integration` | Builds on Supabase safely: migrations, RLS with tested policies on every exposed table, service-role key server-side only, Storage… |
| `tool-discovery` | Finds which CLIs, MCP servers, connectors, plugins and credentials are actually available before choosing an approach, preferring the… |
| `vercel-integration` | Sets up Vercel safely: environment variables scoped per environment, no secrets in client variables, previews away from production data,… |
| `webhook-engineering` | Designs authenticated, replay-safe, idempotent webhooks: raw-body signature checks, timestamp tolerance, event-ID dedup, fast… |

**Agents (6)**

| Agent | Model | Effort | Tools | What it does |
|---|---|---|---|---|
| `browser-automation-specialist` | sonnet | medium | Read, Grep, Glob, Write, Edit, Bash | Creates reliable browser automation and reports actual viewport/browser test evidence. |
| `github-integration-engineer` | sonnet | medium | Read, Grep, Glob, Write, Edit, Bash | Works on scoped GitHub repository/PR/issue automation; requires approval for writes. |
| `mcp-architect` | sonnet | high | Read, Grep, Glob | Reviews MCP server selection, tools, scopes, schemas, transport, and least-privilege configuration. |
| `provider-contract-reviewer` | sonnet | high | Read, Grep, Glob | Read-only reviewer for third-party API contracts, scopes, rate limits, and error semantics. |
| `supabase-integration-specialist` | sonnet | medium | Read, Grep, Glob, Bash | Reviews Supabase schema, Auth, RLS, Storage, Realtime, and Edge Function integration. |
| `vercel-integration-specialist` | sonnet | medium | Read, Grep, Glob, Bash | Reviews Vercel projects, deployments, environments, logs, and safe release paths. |

### anvilos-seo

**Skills (20)**

| Skill | What it is for |
|---|---|
| `seo` | Entry point for search visibility: identifies the SEO question, checks what data and tools exist, routes to the right SEO skills and… |
| `seo-agentic-readiness` | Checks whether AI agents can understand and use the site safely: semantic HTML, server-rendered key content, predictable URLs and forms,… |
| `seo-analytics` | Interprets supplied Search Console and analytics exports: clicks, CTR and position by query, page, device and country, trend breaks, and… |
| `seo-audit` | Runs a scoped site-wide SEO audit: agreed inputs, local scripts on supplied files, specialist checks, findings with evidence, severity and… |
| `seo-backlinks` | Analyses supplied backlink data: referring domains, relevance, anchors, lost and broken links, risky patterns and earned-link… |
| `seo-competitor` | Compares the site with named search competitors from supplied or legitimately accessible evidence (coverage, intent fit, structure)… |
| `seo-content` | Reviews content for search intent, accuracy, originality and expertise, and writes briefs a writer can work from (query, reader, angle,… |
| `seo-drift` | Compares SEO signals against a recorded baseline (robots.txt, sitemaps, titles, canonicals, meta robots, hreflang, structured data) to… |
| `seo-ecommerce` | E-commerce SEO: category and product pages, faceted navigation without crawl traps, variant canonicals, out-of-stock handling, pagination… |
| `seo-geo` | Generative engine optimisation: makes content easier for AI answer engines to understand and cite (clear answers, sourced facts, authors,… |
| `seo-images` | Reviews images for search and users: alt text, file names, modern formats, dimensions, responsive sizes, lazy loading and the largest… |
| `seo-international` | Sets up multilingual and multi-region sites: locale URLs, valid hreflang with return links and x-default, consistent canonicals, no forced… |
| `seo-keyword-research` | Organises keyword opportunities from real data (Search Console, the user's tools, site search, customer language) grouped by intent and… |
| `seo-local` | Improves local search visibility: one useful page per real location, consistent name, address and phone, LocalBusiness data, genuine… |
| `seo-page` | Audits one page end to end (intent, title, meta, headings, depth, links, canonical, structured data, page experience) and its search… |
| `seo-programmatic` | Plans template-generated page sets that each give unique value: enough distinct data per page, quality thresholds, controlled rollout and… |
| `seo-schema` | Audits and writes structured data: valid JSON-LD, the right schema.org types, required properties, and markup that matches visible… |
| `seo-sitemap` | Checks XML sitemaps for validity, coverage and honesty (canonical, indexable, 200-status URLs, accurate lastmod, size limits, discovery),… |
| `seo-technical` | Diagnoses crawling, rendering and indexing: robots, noindex, canonicals, redirects and status codes, duplicates, internal discovery and… |
| `seo-topic-clusters` | Designs topic architecture: pillar and cluster pages, two-way internal links, coverage gaps, and pages to merge or retire, mapping current… |

**Agents (12)**

| Agent | Model | Effort | Tools | What it does |
|---|---|---|---|---|
| `seo-analytics` | sonnet | medium | Read, Grep, Glob, Bash | Analyzes supplied Search Console/analytics exports and reports metric definitions/limitations. |
| `seo-competitor` | sonnet | medium | Read, Grep, Glob, Bash | Researches competitor page strategy using available dated, attributable evidence. |
| `seo-content` | sonnet | medium | Read, Grep, Glob, Bash | Content quality and intent specialist for usefulness, accuracy, originality, and structure. |
| `seo-content-strategist` | sonnet | medium | Read, Grep, Glob, Bash | Builds topic clusters, content briefs, prioritization, and internal-link plans. |
| `seo-ecommerce` | sonnet | medium | Read, Grep, Glob, Bash | E-commerce SEO specialist for product/catalog structure, variants, faceting, and product data. |
| `seo-geo` | sonnet | medium | Read, Grep, Glob, Bash | AI search/citation readiness analyst; avoids unsupported claims about ranking or citations. |
| `seo-international` | sonnet | medium | Read, Grep, Glob, Bash | Reviews international URLs, hreflang, language targeting, and locale consistency. |
| `seo-lead` | sonnet | high | Read, Grep, Glob, Bash | Coordinates an evidence-based SEO audit and delegates only relevant categories. |
| `seo-local` | sonnet | medium | Read, Grep, Glob, Bash | Local SEO specialist for business identity, location landing pages, local data, and reviews. |
| `seo-performance` | sonnet | medium | Read, Grep, Glob, Bash | Performance and Core Web Vitals analyst; separates measured data from source-level hypotheses. |
| `seo-schema` | sonnet | medium | Read, Grep, Glob, Bash | Structured data specialist; checks truthful properties, JSON-LD syntax, and page parity. |
| `seo-technical` | sonnet | medium | Read, Grep, Glob, Bash | Technical SEO specialist for crawling, indexing, canonicalization, sitemaps, rendering, and redirects. |

### anvilos-domain-packs

**Skills (9)**

| Skill | What it is for |
|---|---|
| `ai-engineering` | Builds LLM agents and AI-step automations with bounded autonomy: typed tools, per-action permissions, approval for side effects,… |
| `crm-cms-engineering` | Builds CRM and CMS features: customer records and pipelines, draft/review/publish content models, roles, audit trails, previews and sync… |
| `data-engineering-analytics` | Builds data pipelines and analytics: contracted ingestion, idempotent loads, layered transforms, tested quality checks, defined metrics,… |
| `ecommerce-engineering` | Builds commerce flows correctly: catalogue, pricing, cart, hosted payment fields, server-side money, tax and inventory, an order state… |
| `game-development` | Builds original games: a core loop, deterministic simulation apart from rendering, input, versioned saves, frame and memory budgets, asset… |
| `growth-marketing-engineering` | Builds measurable growth systems: typed tracking plan, consent-aware analytics, experiments with stable assignment and pre-set metrics,… |
| `mobile-engineering` | Builds mobile apps for real conditions: offline and slow networks, background and resume, just-in-time permissions, secure token storage,… |
| `multi-tenant-saas-engineering` | Builds multi-tenant SaaS: a deliberate isolation model, tenant scoping proven by cross-tenant tests, orgs and roles, entitlements,… |
| `product-management` | Connects strategy to delivery: outcome goals, a roadmap of problems, stated prioritisation criteria, segmented feedback, recorded… |

**Agents (8)**

| Agent | Model | Effort | Tools | What it does |
|---|---|---|---|---|
| `ai-agent-architect` | opus | xhigh | Read, Grep, Glob | AI agent architect for tool use, autonomy boundaries, evaluation, and runtime safety. |
| `crm-cms-specialist` | sonnet | medium | Read, Grep, Glob | CRM/CMS specialist for customer lifecycle, content publishing, roles, audit trails, and workflows. |
| `data-engineer` | sonnet | high | Read, Grep, Glob, Write, Edit, Bash | Data platform specialist for ingestion, transformations, data quality, and analytics. |
| `ecommerce-architect` | opus | xhigh | Read, Grep, Glob | E-commerce domain architect for catalog, checkout, payment, seller, and fulfillment boundaries. |
| `game-systems-engineer` | sonnet | high | Read, Grep, Glob, Write, Edit, Bash | Game systems specialist for gameplay architecture, runtime performance, and content pipelines. |
| `growth-engineer` | sonnet | high | Read, Grep, Glob, Write, Edit, Bash | Growth systems specialist for funnels, analytics events, attribution, and experimentation. |
| `mobile-engineer` | sonnet | high | Read, Grep, Glob, Write, Edit, Bash | Mobile specialist for platform behavior, lifecycle, offline state, and mobile UX. |
| `saas-tenant-architect` | opus | xhigh | Read, Grep, Glob | Multi-tenant SaaS architect for tenant isolation, identity, entitlements, and offboarding. |

<!-- anvilos:catalog:end -->
