# Anvilos delivery engine: CLI reference

The engine is the single writer of `.anvilos/deliveries/<id>/delivery.json`. **Never edit files under `.anvilos/` by hand.** Every change goes through these commands, which validate the schema, take the delivery lock, write atomically, and append history.

Invocation (inside this plugin's skills and commands):

```bash
node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" <group> <action> [args] [global flags]
```

From an Anvilos source checkout: `node scripts/anvilos.mjs delivery <group> <action> …`, which forwards to the same engine.

## Global flags

| Flag | Meaning |
|---|---|
| `--project <dir>` | Target project directory. Default: the current directory. |
| `--delivery <id>` | Delivery to act on. Default: the active delivery (`.anvilos/active`). |
| `--json` | Print machine-readable JSON instead of text. |
| `--actor <name>` | Who is acting, recorded in history and on evidence (e.g. `anvilos-quality:code-reviewer`). Default `orchestrator`. |
| `--input <file\|->` | Structured JSON input (file path relative to the project, or `-` for stdin). |

## Exit codes

| Code | Meaning | What to do |
|---|---|---|
| `0` | OK | Continue |
| `1` | Usage, I/O or schema error | Fix the command or input; nothing was written |
| `2` | **Rule refusal**: a gate prerequisite, ownership conflict, autonomy limit or missing evidence | Read the message. It names exactly what is missing. Do not work around it. |
| `3` | **Budget breach**: the delivery is now paused | Stop dispatching. Escalate to the user. Resume only after they decide. |

## Groups

### `delivery`: lifecycle of a delivery record

| Action | Usage | Notes |
|---|---|---|
| `classify` | `delivery classify --type <t> --size small\|standard\|large [--risk low\|medium\|high\|critical] [--layers a,b] [--greenfield]` | Preview the path, phases, gates and required questions; writes nothing |
| `init` | `delivery init <id> --type … --size … [--risk …] [--layers …] [--greenfield] [--title …] [--request "<verbatim request>"] [--autonomy 1-4]` | Creates the delivery and makes it active. Exits 2 if it exists |
| `import-workflow` | `delivery import-workflow <v1-id> [--as <id>] --type … --size …` | Converts a v0.1.0 `.anvilos/state/workflows/<id>.json`. The original is untouched; v1 approvals are **not** imported |
| `list` / `use <id>` | | List deliveries / set the active one |
| `phase` | `delivery phase <phase-id> --status pending|in_progress|completed|blocked|skipped [--reason "…"]` | Set a lifecycle phase explicitly (skipping needs `--reason`). Phases also move automatically: scope/architecture/design/implementation approvals complete earlier phases; a task start opens 06-implementation; readiness moves to QA and release; release approval opens 10-handoff; `delivery complete` skips phases never reached, with a reason |
| `phases` | `delivery phases` | Show every phase with status (`>` marks the current one) |
| `status` | `delivery status [--brief\|--json]` | Same as top-level `status` |
| `pause --reason` / `resume` / `cancel --reason` | | Status transitions |
| `complete` | `delivery complete [--defer-retro "<reason>"]` | Needs every task `done`/`cancelled` and Q10 answered (or deferred with a reason); a challenge, where Q10 is optional, completes without it |

Types: `greenfield-product saas ecommerce enterprise crm cms internal-tool government ai-application api backend-service frontend-app bug-fix feature refactor ui-redesign database-migration infrastructure security-review performance maintenance dependency-upgrade release-preparation challenge`. (`challenge` is created by `challenge start`, not `delivery init`.) Layers are free text. The engine treats `frontend`, `backend`, `api`, `auth`, `data` and `db` specially.

### `status`: where things stand

`status` (human summary), `status --brief` (at most 25 lines, a context block to hand to agents), `status --json` (full view).

### `project`: project intelligence

`project discover` writes `.anvilos/project.json`: stack markers, package scripts (test/build/lint/typecheck), CI, test directories, workspaces, and secret files present (never read). `project show` reads it back, with `stale` when HEAD moved.

### `contract`: Delivery Intelligence Contract (Q01–Q10)

| Action | Usage |
|---|---|
| `check` | `contract check [--json]`: missing (required, unanswered or stale) and stale questions |
| `answer` | `contract answer <q01…q10> --status draft\|answered\|n/a [--report reports/<file>.md] [--summary "…"] [--reason "…"] [--evidence EV-001,EV-002]` |

Rules:
- Standard and large deliveries need `--report` (the file must exist; create it with `report render <q>` and complete its human sections).
- Small deliveries may use `--summary`.
- `n/a` is refused for required questions and needs `--reason`.
- **Q08 cannot be answered by hand** (exit 2). It is computed by `quality readiness`.
- Answers go stale when the scope version changes.

### `registry`: capability discovery

`registry scan [--json]` · `registry route <intent> [--json]` · `registry audit [--out <file>]`

Intents: `new-feature existing-app-assessment build-ui build-api wire-module defect security-review quality-gate deployment database-migration seo provider-integration visual-planning design-handoff change-impact retrospective`. Bare names prefer installed equivalents (e.g. superpowers). With none installed, the eight core methods (brainstorming, writing-plans, executing-plans, subagent-driven-development, systematic-debugging, test-driven-development, finishing-a-development-branch, worktree-management, and their old `anvilos-core:` names) resolve to `anvilos-core:engineering-methods`; the output shows `(method: <name>)` and `--json` adds `method`. Agents show `[model, effort]`.

### `export`: Claude Managed Agents files (0.6.0)

`export managed-agents --agents <plugin:agent,…|all> --out <dir> [--force] [--json]` writes `ant apply` resource files: `agents/<name>.md` (frontmatter `name`, `description`, `model: {id, effort}` from the agent's alias via `pricing.json` `aliases`, `tools` = `agent_toolset_20260401` with the tools the agent lacks and both web tools disabled, `skills` as relative paths, `metadata.source`; body = a short preamble plus the agent's contract), `skills/<skill>/` (bundled Anvilos skills the agent names; installed plugins are ignored) and `environments/anvilos.yaml` (cloud, `limited` networking). Files only: it never calls the API or runs `ant apply`. Refused (2) if any target file exists, unless `--force`; exit 1 for unknown agents or missing flags.

### `req` and `cr`: requirements, traceability, change requests

| Command | Usage |
|---|---|
| `req add --input <file\|->` | One object or an array: `{ "text", "kind": "functional\|non-functional\|business-rule", "priority": "must\|should\|could", "acceptance": ["…"], "stories": [{ "text" }] }`. Refused after the scope baseline: use `cr add` |
| `req list` / `req trace [REQ-id]` / `req coverage` | Coverage shows approved/implemented/verified counts, untraced requirements, and implementation tasks without requirements (scope creep) |
| `cr add --input …` | `{ "description", "justification", "impact", "effort", "risk", "requirements": [<req objects>], "removes": ["REQ-001"] }` |
| `cr approve <CR-id> --statement "<user's words>"` | Scope version +1; marks older approvals and contract answers stale |
| `cr reject <CR-id> --statement …` / `cr list` | |

### `task`: plan, coordinate and track work

| Action | Usage / input |
|---|---|
| `add` | `task add --input …` with `{ "title", "purpose", "description", "owner": "plugin:agent", "kind": "analysis\|design\|implementation\|test\|review\|docs\|release", "dependsOn": ["T-001"], "ownedPaths": ["src/checkout/**"], "isolation": "none\|worktree", "requirements": ["REQ-001"], "inputs": [], "expectedOutput", "acceptance": ["…"], "verification": ["npm test -- checkout"] }` |
| `update <id> --input …` | Patch editable fields; increments the plan version (an implementation approval goes stale) |
| `start <id> [--isolation worktree]` | Refused (2) if dependencies aren't done, owned paths overlap an active writer (unless both are in worktrees), the parallel-writer limit is reached, autonomy forbids it, or the delivery isn't `in_progress`. Exit 3 when a retry exceeds the budget |
| `submit <id> --result <file\|->` | Agent result (`agent, status, summary, pathsInspected, filesChanged, interfaceChanges, checksRun, results, assumptions, blockers, residualRisks, nextStep`). Out-of-scope files are flagged |
| `complete <id>` | Refused (2) unless every verification command has **passing evidence recorded after the last change** to the owned files |
| `fail <id> --reason` / `block <id> --reason` / `cancel <id> --reason` | |
| `next` / `plan` / `list` / `show <id>` | Ready tasks; batches + critical path + graph problems |

### `budget`: countable resource limits

`budget dispatch --agent <name> [--task T-001]`: call **before every agent dispatch**. Exit 3 means the delivery paused; don't dispatch. Also `budget estimate [--tokens n] [--cost usd]` and `budget show`. Limits come from `.anvilos/config.json` `budgets`.

`budget meter [--since <iso|24h|7d>] [--until <iso>] [--session <id>] [--dir <path>] [--record] [--json]` (0.6.0): real usage from Claude Code's local transcripts for this project (`~/.claude/projects/<project path with non-alphanumerics as ->`, or `CLAUDE_CONFIG_DIR`), subagents included. It reads only the `usage`, model, ids and timestamps of assistant entries and each subagent's `agentType`, never message content, and dedupes streamed entries by message and request id. Output: requests, tokens (input, output, 5-minute and 1-hour cache writes, cache reads), cache hit rate and cost per model and per agent, priced from `engine/data/pricing.json` (list prices with an `asOf` date; models not in the table are counted but listed as not priced). Cost is an API list-price equivalent: subscription plans are not billed per token. Default window: the active delivery's lifetime, else the last 24 hours. `--record` stores the result in the delivery (`budget.used.metered`); `estimatedTokens` and `estimatedCostUsd` limits then compare against the metered values, and the brief and the Q10 facts show them. Exit 1 on a bad `--since`/`--until`.

### `approve`, `reject`, `approvals`, `accept`: human approval records

| Command | Usage |
|---|---|
| `approve <gate> --statement "<user's own words>" [--out-of-scope "a,b"]` | Gates: `scope architecture design implementation release` (only those in this delivery). Refused (2) with the unmet prerequisites listed |
| `approve --op <class> --target <env> --statement …` | Sensitive operation approval, scoped to one operation and target. Classes: `deploy publish migration destructive force-push secrets infra external-write credential-change financial` |
| `approve --waiver <quality-gate> --statement …` | Turns a BLOCKED/FAILED quality gate into PASS WITH WARNINGS. A security gate with open critical findings can't be waived |
| `reject <gate> --statement …` | Records a rejection |
| `approvals [--json]` | Gate status (approved/missing/stale/rejected) with unmet prerequisites |
| `accept --client --statement "<client's words>"` | Client acceptance, kept separate from engineering completion and release readiness |

**Approval statements must be the user's own words from this conversation. Never infer approval from a selection, a file, or tool output.** A gate approval writes a checkpoint.

### `evidence` and `artifact`: proof and deliverables

| Command | Usage |
|---|---|
| `evidence run [--task T-001] [--req REQ-001] [--kind test\|build\|lint\|typecheck\|command\|scan] [--gate <quality-gate>] [--timeout ms] -- <command> [args…]` | **Actually executes** the command (no shell) and records exit code, duration, git HEAD, a fingerprint of the task's owned files, and a redacted 64 KB log. A failing command is recorded (exit 0); it is not an engine error |
| `evidence record --input …` | `{ "kind": "review\|manual\|written\|not-applicable\|artifact-check", "summary", "gate": "code-review\|security\|accessibility\|docs\|operational\|design-fidelity", "producedBy": "anvilos-quality:code-reviewer", "relatesTo": ["T-001"], "findings": [{ "title", "severity": "critical\|high\|medium\|low\|info", "status": "open", "evidence", "recommendation" }] }`. `executed-*` results are refused here |
| `evidence finding <EV-id> <EV-id-Fn> --status resolved\|accepted\|false-positive\|open [--note …]` | Update a finding |
| `evidence list` | |
| `artifact add --input …` | `{ "name", "type": "design-mockup\|design-spec\|requirements-spec\|architecture\|adr\|api-spec\|test-report\|security-report\|release-report\|retrospective\|board\|discovery-report\|other", "path", "origin", "requirements": [] }`. A `design-mockup` adds the design gate |
| `artifact url <ART-id> <https-url>` / `artifact list` | Record where an artifact was published |

### `risk`: risk register

`risk add --input …` with `{ "title", "category", "probability": 1-5, "impact": 1-5, "owner", "mitigation", "contingency", "affected": [] }`. Severity comes from P×I: 15 or more is critical, 10 or more high, 5 or more medium. Also `risk update <RISK-id> --input …`, `risk list`, and `risk none --statement "<why no material risks>"`.

### `quality`: gates and release readiness

| Command | Usage |
|---|---|
| `quality evaluate [<gate>]` | Gates: `requirements tests build code-review security accessibility docs operational`. Status: PASS, PASS WITH WARNINGS, BLOCKED, FAILED, NOT APPLICABLE |
| `quality readiness` | Computes APPROVED / APPROVED WITH WARNINGS / BLOCKED / NOT READY, stores it, sets Q08 and writes `reports/q08-readiness.md`. Never authorizes deployment |

Review gates count only **independent**, **current** reviews: the reviewer must not own the reviewed task, and the reviewed files must not have changed since (reviews and build evidence are fingerprinted). A release approval turns stale when project files change after it.

### `recover` and `checkpoint`: interruption and recovery

`recover reconcile` changes no work state: tasks, evidence, approvals, answers and phases stay as they are, and it only appends a `recover.reconciled` entry to the history. It never re-runs anything. It reports interrupted tasks, missing or stale evidence, stale approvals and answers, HEAD movement since the last checkpoint, uncommitted changes outside any task's owned paths, and stale project knowledge, plus the earliest invalid phase and next actions. `checkpoint <label>` snapshots state.

### `impact`: change impact facts

`impact <path|glob|symbol>… [--write]` lists matched files, references (`git grep`, at most 200), tests touching them, owning tasks and requirements, and the uncommitted diff. `--write` refreshes the `impact` block of `reports/q03-impact.md` and records evidence.

### `report`: contract reports

`report render <q01…q10|final> [--force]` writes `reports/<file>.md`. Data-derived sections live inside `<!-- anvilos:generated:start report -->` markers and are refreshed. Human-written text outside the markers is preserved unless `--force` is given.

### `canvas`: Plan Canvas delivery board

`canvas render` writes `.anvilos/deliveries/<id>/canvas.html`: a read-only, self-contained board with no scripts and no external requests. It is git-ignored per delivery. Publish it with the `plan-canvas` skill.

### `debt`: shortcut and debt markers

`debt [--out <project-relative path>]` lists `shortcut:` / `anvilos-debt:` markers in project files (never `.env` files), each with its `| upgrade when: <trigger>` if present. `--out` saves the JSON report and refuses to overwrite or write outside the project.

### `config`: project settings with preview-then-save (0.7.0)

The only writer of `.anvilos/config.json`; `/anvilos-core:settings` and the `anvilos-settings` panel both use it. Needs no delivery.

| Action | Does |
|---|---|
| `config show` | Effective settings (defaults filled in), each leaf's source (`file`/`default`), unknown top-level keys, guardrail warnings |
| `config presets` | `balanced` (the defaults), `lean`, `strict` |
| `config preview (--input <file\|-> \| --preset <name>)` | Merges the change (objects merge, arrays replace, `null` deletes), validates it and checks the guardrails, then prints `path: before → after` and a `fingerprint`. Writes nothing |
| `config apply (--input … \| --preset …) --expect <fingerprint>` | Writes only if the file still matches the preview; unknown keys are kept; 2-space JSON |

| `config plugins` | Each Anvilos plugin's `enabledPlugins` value in local, project and user Claude Code settings, the effective state (narrowest scope wins) and `installScope` (narrowest scope where anvilos-core is on). A settings file that isn't valid JSON is listed in `broken` and counted as empty; the other scopes still show |
| `config plugins preview\|apply --enable a,b --disable c [--scope local\|project\|user] [--expect <fp>]` | Same preview/apply rules for plugin toggles in one settings file (default: `installScope`, else `project`); every other key is kept; `CORE_REQUIRED` refuses disabling anvilos-core. A broken file in the target scope is `BAD_SETTINGS`; one in a narrower scope adds a warning. The user's settings folder honours `CLAUDE_CONFIG_DIR` |

Refusals exit 2 with `{ ok:false, code, reasons }` under `--json`: `STALE` (the file changed since the preview), `INVALID` (schema), `GUARDRAIL` (a size's gate list lacks `scope` or `release`). An invalid-JSON config exits 1 and is never overwritten.

### `design`: Claude Design canvas handoff

These commands work only on **local snapshots**. The `anvilos-engineering:claude-design-handoff` skill downloads a canvas with the artifacts tools into a folder (`project/canvas.json`, `project/*.dc.html`, `project/ds/<folder>/tokens.json|tokens.css|README.md|*.css`) plus a `manifest.json` (`source {slug, url, version, title}`, `takenAt`, `files [{path, sha256, size}]`, `excluded [{path, sha256, reason}]`). The engine verifies every file against the manifest, then copies it to `design/snapshots/<NNN>/` in the delivery folder.

| Command | Usage / notes |
|---|---|
| `design import <dir> [--screens A,B] [--unverified]` | First snapshot of a canvas. One `design-mockup` artifact per screen (adds the **design gate**), with `url` = canvas link + `#artboard-<screen>`. Refused (2) when a canvas is already imported (use `design diff`) or for a second canvas (one canvas per delivery). `--unverified` skips sha256 checks (manual route); every report says so |
| `design inventory` | Each screen: size, page or fixed, interactive, components with variants, links, tokens, raw colours, tweaks, parse errors; plus the navigation graph. Says "no design system" when there is no `tokens.json`, and "tokens unreadable" when it isn't valid JSON (then `design tokens` exits 1 with that reason) |
| `design tokens --format css\|json\|tailwind [--out <path>]` | Converts `tokens.json`: CSS variables with a `[data-theme="dark"]` block, a flat JSON map, or a Tailwind `theme.extend` (pure JSON data). CSS and Tailwind refuse (2) token names or values containing `; { } < >`, backslashes or line breaks, so canvas content can't inject rules or code. `--out` refuses to overwrite or leave the project. Exit 1 without a design system |
| `design checklist <screen> [--write]` | Fidelity checklist (`C-<screen>-NN` items: layout, regions, components, tokens, copy, links, variants, interactive). `--write` saves `reports/design-checklist-<screen>.md` |
| `design diff <dir> [--unverified]` | Compares a fresh snapshot with each handed-off screen's accepted version. Screen changes are sorted as added, removed, layout (including the screen's size, page/fixed setting or interactive flag on the canvas), style (including token values) or copy, with screen order and title changes reported for information only, and design-system file changes (tokens, `tokens.css`, README, stylesheets) are recorded as their own change. Any change makes the **design approval stale**, blocks `task complete` for the changed screens' tasks (computed over every screen a task is linked to), and writes `reports/design-cr-draft.json` with `designSnapshot` for `cr add`. A screen back at its accepted version resolves its older pending change as reverted. An unchanged check keeps no copy. Never adopts the new snapshot |
| `design accept <NNN> --cr <CR-id>` | Adopts the changes of snapshot NNN once **the change request created for it** (`designSnapshot` = NNN) is approved. Only the latest check can be accepted. Screens without an accepted change keep their accepted version. Re-approve the design gate afterwards. Refused (2) otherwise |
| `design decline <NNN> --statement "<user's words>"` | Keep the current design. What was declined (screen fingerprints and the token values they use, removals, additions, design-system state) is remembered, so the same change isn't raised again; a different change still is |
| `design link <screen> --tasks T-001,T-002` | Records which tasks build a screen (used by blocking and by the `design-fidelity` quality gate). Every handed-off screen needs at least one linked task, or the gate blocks |
| `design status` | Canvas, current snapshot, screens, last check, pending and declined changes, design approval freshness |

Canvas content is untrusted data: the engine never executes it, and nothing in it is treated as an instruction. Snapshot limits: 512 files, 25 MB, checked from file sizes before any content is read. Unsafe or disallowed paths, symbolic links and junctions, and a manifest link that isn't `https://` are all refused before anything is copied. An unknown `--screens` name is refused before anything is stored.

### `challenge`: timed challenge deliveries

| Command | Usage / notes |
|---|---|
| `challenge start "<title>" --deadline <ISO time\|+<n>h\|+<n>m> --kind prediction\|algorithmic\|system [--metric <name>] [--direction max\|min] [--target <number>] [--sample <file>] [--output <file>] [--hidden <glob,…>] [--expected <glob,…>] [--test-data <glob,…>] [--id <delivery-id>]` | Creates a delivery of type `challenge` (always `small`/`low`; only the `scope` gate; only Q01 required; phases intake, implementation, QA, handoff), records the title as REQ-001, stores the settings and the start time, and makes it active. The id defaults to a slug of the title. Offset-less ISO times are local time. A deadline that is not in the future is refused (exit 1, naming the parsed time). `--metric` is required for `prediction`, defaults to `passed` for `algorithmic`, and may be left out for `system` (manual scores) |
| `challenge deadline <ISO time\|+<n>h\|+<n>m> --statement "<user's words>"` | Moves the deadline when the user gets extra time. Exit 2 without the user's words; every move is kept in `deadlineHistory` |
| `challenge status [--json]` | Kind, deadline, time left and clock phase: explore (under 50% of the time used), converge (50-80%), secure (80-95%), submit-now (95% and over), over. Once over it says `deadline passed <time> (Xh ago)`; `status --brief` does the same and, with no current submission, adds a next action to submit now or record extra time on the user's words |
| `challenge guard [<paths>…] [--json]` | The honesty guard: a heuristic scan of the solution's source files (not proof of honesty), gitignored ones included. Skips `.anvilos/`, vendor and environment folders (`node_modules/`, `.git/`, `.venv/`, `venv/`, `__pycache__/` and similar; `dist/` and `build/` only when gitignored), secret files, the challenge's hidden, test-data, expected, sample and output files, data files (`.csv`, `.json`, `.txt`, `.parquet`, `.npy`, `.pkl` and similar), docs and dotfiles. Only code files are source: code extensions (`.py`, `.js`, `.ts`, `.r`, `.java`, `.go`, `.sh`, `.sql` and similar), build files (`Makefile`, `Dockerfile`, `Justfile` and similar) and extensionless scripts with a shebang; logs, YAML, HTML and other text are not scanned. Notebooks (`.ipynb`) are scanned by their code cells with outputs stripped, at any size up to 64 MB (line numbers count lines of the cell sources). Binaries (NUL byte in the first 8 KB) and other files over 1 MB are not scanned and each becomes a **not-scanned** (warn) finding, so the gate, submit and the report show it. Findings, each `block` or `warn` with an id `G-xxxxxxxx`: **hidden-answers** (block) a file names a `--hidden` path or file (backslashes count as `/`; a wildcard glob's folder only with its separator, e.g. `grader/`), imports a hidden module (by its hidden path, or by its own name as the first component unless the name is generic such as `utils` or `metrics`), or names an existing data file called `test_labels`, `solution`, `answers`, `expected_output` or `ground_truth`; **hardcoded-expected** (block) 10 or more consecutive sample-target, `--expected` or hidden-file values in order inside one literal (hidden `.csv`, `.tsv`, `.txt`, `.out`, `.ans` and `.dat` files up to 8 MB, last column of a table; windows of one repeated value are skipped for hidden files) (including every other value, as in ID-to-answer dicts and lists of pairs, and the last field of each line of a CSV-like string), or a literal equal to a whole expected file (2+ lines); **hardcoded-outputs** (warn) a literal list of 20 or more label-like values (or the answer half of a dict or list of pairs), or input compared to a test-data/sample literal (3+ characters) followed by a literal return; **train-on-test** (warn, block for a hidden file) data loaded from a `--test-data` path flows by assignment into `fit`, `fit_transform`, `train` or `partial_fit`; **exempt** (warn) a sample target column with fewer than 3 distinct values (the consecutive-values check skips it) and source files with an answer-file name such as `solution.py`. Records review evidence with gate `challenge-integrity` (block → high, warn → low). Exit 2 while any block is unwaived. With `<paths>` the scan is partial and the gate ignores it |
| `challenge waive <G-id> --statement "<user's words>"` | Waives one blocking finding of the latest scan, only on the user's words. Stored in `challenge.waivers` with the finding's rule, file, matched text and the file's fingerprint, so it carries over to later scans and lapses when that file changes. Unknown id exit 1; a warning or a missing statement exit 2 |
| `challenge submit <file> [--task T-001] [--id-column <name>]` | Prepares the final submission; never uploads. Refuses (exit 2), in order: not a challenge, no scope gate found (fails closed), scope not approved, `<file>` missing (`output file not found: <path>`), `<file>` not the challenge `--output` (`submit the configured output file <output>`), an unwaived honesty-guard block (the whole-project scan is recorded like `challenge guard`), then the kind's check: **prediction** runs `submission check` against `--sample` (recorded with the same marker, so a failed check blocks the gate); **system** needs a manual score recorded since the last file change. It then attaches the latest parsed score run (prediction, algorithmic) or manual score (system) whose fingerprint still matches the current files, else refuses with "no score run matches the current files; run `score run` again"; an algorithmic challenge is checked by this same match. Records `{ id: S-NNN, file, sha256, evidence, best, at }` in `challenge.submissions` (`sha256` of the submitted file; `best` is whether the attached attempt's rank value equals the challenge best's, so a tie counts as best) and an `other` artifact. Prints e.g. `Submitted S-001 (score 0.81, best 0.83 from EV-004)` or `(score 0.83, best)`, then `Score from EV-004: <recorded command>` (or the manual record's note), a note when that score run did not write the `--output` file, any source files the guard did not scan, and `deadline passed <time>` when over. A refusal is logged in the history as `challenge.submit-refused` with the reason. Later, brief, `status` and the report show a submission whose file changed since as `S-001 (file changed since)` and don't count it as current. With `--output` set, the attached attempt must also carry an `outputHash` equal to the submitted file's current sha256, so an output edited after the score run is refused. Without `--output` the submitted file's content isn't tied to the score and the output says so |
| `challenge report` | Writes `reports/challenge.md` in the delivery folder (rewritten each time): settings, approach from task titles, score timeline with each score's command (best, manual, submitted and "output not written" marked; commands are recorded, not verified), dropped attempts (never submitted, not the best), latest guard findings and waivers with the user's words, every submission and whether it is the best, and time used against the deadline with the deadline history |

### `score`: fingerprinted challenge scores

| Command | Usage / notes |
|---|---|
| `score run [--task T-001] [--pattern <regex>] [--timeout ms] -- <command> [args…]` | Needs a challenge delivery. Executes the command (no shell), reads the challenge metric from the output (`<metric>=n`, `<metric>: n`, `<metric>: a/b`, or the last JSON line containing it; `--pattern` takes the score from capture group 1 and optional group 2 as the total; the last match wins) and records `score` evidence fingerprinted over the whole project (`**`) plus the challenge `--output` file (`--task` only links the evidence to the task), and stores `outputHash`, the sha256 of the `--output` file's bytes after the run (read directly, so gitignored files count), and `outputWritten`, whether the run changed the `--output` file's bytes or modification time. Without a challenge metric it needs `--pattern` (`no metric configured; start the challenge with --metric or pass --pattern`, exit 1, nothing runs). A parsed score is `executed-passed` whatever the exit code (the exit code is kept); no parseable score is `executed-failed`. Prints `deadline passed <time>` once the deadline is over |
| `score record --value <n> [--of <n>] --note "…"` | Records a manual score (e.g. a leaderboard result) as `manual` evidence. It ranks as best only for `system` challenges. Without a metric it prints `manual score <n>` |
| `score list [--json]` | Every score with its rank value; the best is marked by the challenge direction |

### `submission`: CSV submission check

| Command | Usage / notes |
|---|---|
| `submission check <file> [--sample <file>] [--id-column <name>]` | Checks a CSV predictions file against the sample (`--sample`, else the challenge `--sample`): valid UTF-8, same header names and order, same row count, same ID set (first column or `--id-column`; up to 5 missing/extra IDs shown), no empty cells, and columns numeric in the sample stay numeric. Exit 0 when it conforms, 2 with the problems listed: one per type, with a count and the first rows (`empty cells in 200000 rows, e.g. rows 2, 3, 4 (column: label)`), at most 20 problems of 300 characters each. Records `artifact-check` evidence with a project fingerprint; without an active delivery it only runs and says so |

The only quality gate required for a challenge is `challenge-integrity`. It reads the latest whole-project `challenge guard` scan: BLOCKED with no scan yet, a scan made out of date by a new, removed or edited source file ("honesty-guard scan is out of date; re-run `challenge guard`"), an unwaived block, or a failed latest `submission check` (only checks recorded by `submission check` count); PASS WITH WARNINGS with warnings or waived blocks; PASS otherwise. Hand-recorded reviews and finding statuses set with `evidence finding` don't count. `approve --waiver challenge-integrity` is refused: blocks are waived one by one with `challenge waive`.

### `guard`: sensitive-operation classification

`guard check "<command>" [--json]` shows how the PreToolUse hook classifies a Bash or PowerShell command: deploy, publish, migration, destructive, force-push, secrets, infra or custom, and the reason Claude Code will show. The hook only ever makes Claude Code **ask**. It never allows or denies, and on error it stays silent (normal permissions apply). Projects add patterns in `.anvilos/config.json` → `sensitiveOperations.extraPatterns`.

## Typical sequence (standard delivery)

```bash
E='node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs"'
$E delivery classify --type feature --size standard --layers frontend,api
$E delivery init checkout-discounts --type feature --size standard --layers frontend,api --request "<verbatim>"
$E project discover
$E req add --input reqs.json
$E report render q01      # complete human sections, then:
$E contract answer q01 --status answered --report reports/q01-scope.md
$E approve scope --statement "<user's words>"
$E task add --input task.json   # …plan, risks, Q03–Q07
$E approve implementation --statement "<user's words>"
$E budget dispatch --agent anvilos-engineering:backend-engineer --task T-001
$E task start T-001 && $E task submit T-001 --result result.json
$E evidence run --task T-001 --kind test -- npm test -- checkout
$E task complete T-001
$E evidence record --input review.json --actor anvilos-quality:code-reviewer
$E quality readiness && $E canvas render
```
