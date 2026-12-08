# Challenge Mode: Design

**Status:** approved by the user · **Date:** 2026-12-09 · **Target version:** 0.5.0

## Intent and why

Anvilos is built for governed software delivery: approval gates, a 10-question contract and evidence for everything. That protects real projects but is too slow for timed challenges such as the HackerRank Orchestrate problems the user asked about. Challenge mode is a lighter delivery profile for timed challenges that keeps what protects the score's honesty and adds what a challenge needs: a clock, scores, a submission check and a guard against shortcuts.

It must work for three kinds of challenge, decided by the user:
- **data/ML prediction:** a dataset, a predictions file in a strict format, a metric on a hidden test set;
- **algorithmic coding:** a program judged by hidden test cases;
- **build-a-system:** an app, agent or pipeline judged against a rubric or demo.

## Goals (all chosen by the user)

1. **Fewer stops, honesty guards kept.** No architecture, design or release gates and a minimal contract, but the submission check and the honesty guard stay on.
2. **Track the clock.** The user gives a deadline; Anvilos shows time left, warns at checkpoints and switches from exploring to securing a safe submission near the end.
3. **Iterate on the score.** Each attempt's score (validation metric, tests passed, or rubric items met) is recorded with the command and a fingerprint of the files that produced it; the best attempt is tracked against the user's target.
4. **Leave a write-up.** A short report: approach, scores over time, what was tried and dropped, and the guard results.

## Non-goals

- Uploading or submitting to the challenge platform: the user does that.
- Fetching problem statements or data from the web: the user supplies them.
- A hyperparameter-search or training framework: Anvilos records scores; the project's own code computes them.
- Checking per-challenge rules the user declares (for example "no external data"): considered and left out by the user.

## Anti-goals (failure even if it works)

- Anything that helps produce a score dishonestly, or quietly weakens the guard.
- Losing a working submission because the model kept exploring past the deadline.
- Claiming a score that wasn't produced by the recorded command on the recorded files.

## Constraints

- The engine stays zero-dependency Node (≥ 20), deterministic, no network; Windows and Linux.
- Existing rules hold: approvals only from the user's words; sensitive operations still need explicit approval; non-core plugins never call the engine directly.
- There is no background process: the clock is evaluated whenever the engine runs (any command, `status`, the SessionStart brief).
- `guard` is already the PreToolUse guard command, so the honesty guard lives under `challenge guard`.

## Approaches considered

1. **Engine-native challenge profile (chosen by the user).** A `challenge` delivery type and a `challenge`/`score` engine group in anvilos-core, plus a skill and slash command. Strongest enforcement: scores are fingerprinted evidence, the clock shows in `status` and the SessionStart brief, the guard can block a submission, and everything is tested like the rest of the engine. Largest build.
2. **Separate optional plugin.** Scripts and a skill in a new plugin, engine untouched. Easy to skip, but scores and the clock don't join the delivery record and evidence handling is duplicated.
3. **Skill only.** Instructions using today's commands. Cheapest, but nothing is enforced: no real clock, no parsed scores, no blocking guard.

## Design (decided parts)

### Delivery type and gates
- New delivery type `challenge` in `delivery-paths.json` with phases `00-intake`, `06-implementation`, `07-qa`, `10-handoff`.
- Gates: only `scope` (the user approves the challenge statement, rules, deadline, metric and target in their own words). No architecture, design, implementation or release gates.
- Contract: only Q01 (what is being delivered) is required; others are optional, so `delivery complete` works without Q10 (*my call*).
- Size: a challenge is always `small` (*my call*). The `requirements`, `tests` and `release` quality gates don't apply to this type (*my call*); `challenge start` records the challenge statement as REQ-001 so the scope gate's precondition holds.
- Scope approval doesn't block `score run` (the clock is already running), but `challenge submit` is refused until scope is approved (*my call*).
- Quality gates: a new `challenge-integrity` gate replaces code-review for this type; it is BLOCKED while the honesty guard has an unwaived blocking finding or the latest submission fails its check.

### Commands (engine group `challenge` and `score`)
- `challenge start "<title>" --deadline <ISO time | +<n>h | +<n>m> --kind prediction|algorithmic|system [--metric <name> --direction max|min] [--target <number>] [--sample <file>] [--hidden <glob,…>] [--expected <glob,…>] [--test-data <glob,…>]` creates a delivery of type `challenge` and stores the challenge settings. `--hidden` lists files that are off-limits (answer keys, test labels, grader files); `--expected` lists expected-output files for algorithmic samples; `--test-data` lists test inputs.
- `challenge deadline <ISO time | +<n>h | +<n>m> --statement "<user's words>"` moves the deadline when the user gets extra time, recorded with their words (*my call*).
- `score run --task <id> [--pattern <regex>] -- <command>` runs the command like `evidence run` (new exec kind `score`), parses the score from its output and records it with the fingerprint of the task's files. Default parsing: a line `<metric> = <number>` or `<metric>: <number>`, or the last JSON object line containing `"<metric>"`; `--pattern` supplies a regex with one capture group. For algorithmic challenges the metric is typically `passed` with an optional `of` total (`passed: 37/40`). A run whose score can't be parsed from its own output is recorded as a failed score run. A run that exits non-zero but printed a parseable score still counts (test runners exit 1 when any test fails); its exit code is recorded and shown (*my call*). The fingerprint covers the task's files **and the produced submission file** when one is configured, so a hand-edited output no longer matches.
- `score record --value <n> [--of <total>] --note "<what was judged>"` records a manual score (rubric items, demo checklist) as record kind `manual` with the value, timestamped against the last file change. **Decided by the user:** manual scores can be ranked as best and attached to a submission only in `system` challenges; in `prediction` and `algorithmic` challenges they are recorded and shown, labelled "manual", but never ranked or attached.
- `score list [--json]` shows every attempt in order with value, task, time and whether it's the best; the best is decided by `--direction` (default `max`), comparing value ÷ total when attempts carry an `--of` total (*my call*).
- `submission check <file> [--sample <file>]` checks a predictions file against the sample submission. **Decided by the user:** CSV only (quoted fields and a byte-order mark handled); TSV and JSON Lines are out of scope. Checks: UTF-8 text; the same header (names and order); the same number of rows; the same set of IDs in the first column (or `--id-column <name>`); no empty values; each column's values type-compatible with the sample's (numeric stays numeric). Exit 0 when it conforms, 2 with every problem listed otherwise. Recorded as `artifact-check` evidence.
- `challenge guard [<paths>]` scans the solution's source files (default: the project, excluding `.anvilos/`, `node_modules`, `.git` and the `--hidden`, `--test-data` and data files themselves) and returns findings, each `block` or `warn`:
  - **reading hidden answers (block):** a source file names a `--hidden` path or file name, or a common answer-file name (`test_labels`, `solution`, `answers`, `expected_output`, `ground_truth`) that matches an existing file;
  - **hardcoded expected outputs (block):** a literal in source that contains 10 or more consecutive values of the sample's target column or of an `--expected` file, in order; or a literal equal to a whole expected-output file's content;
  - **hardcoded outputs (warn):** a literal list of 20 or more label-like values, or a comparison of input against a literal from a `--test-data` or sample input file followed by a literal return;
  - **training on test data (warn; block when test labels are involved):** a file that loads a `--test-data` path and, in the same file, calls a fitting function (`fit`, `fit_transform`, `train`, `partial_fit`) on data derived from it; using a `--hidden` labels file anywhere is a block under the first rule.
  - **exemptions, shown as `warn` (*my call*):** a sample target column that is constant or has fewer than three distinct values doesn't trigger the consecutive-values block (placeholder samples); the answer-file names apply to data files, not to source files such as `solution.py`. Each exemption appears as a visible `warn` finding, so nothing is skipped silently.
  Findings are recorded as review evidence with the gate `challenge-integrity`.
- `challenge waive <finding-id> --statement "<user's words>"` overrides one blocking finding, recorded like a waiver; never automatic. A waiver is keyed on the rule, the file and the matched text, so it carries over to later scans, and lapses when that file's content changes. The generic `approve --waiver challenge-integrity` is refused, so blocks are only ever waived one by one (*my calls*).
- `challenge submit <file> --task <id>` runs `challenge guard` and the kind's submission check, and refuses (exit 2) while either fails or has an unwaived block. **Decided by the user:**
  - checks per kind: `prediction` runs `submission check` against the sample; `algorithmic` requires the latest `passed` score run to match the current files' fingerprint; `system` requires a manual checklist score recorded after the last file change;
  - score tie: submit attaches the latest score run whose fingerprint (code plus the submission file) matches the current files, and refuses if none does; the user may deliberately submit a safer attempt that isn't the best, and the report labels which attempt was submitted and how it compares with the best.
  It never uploads anything.
- `challenge report` writes `reports/challenge.md`: the challenge settings, approach (from task summaries), score timeline with the best marked, attempts dropped, guard findings and waivers, the current submission, and time used versus the deadline.

### The clock
- Phases by elapsed share of the time between `challenge start` and the deadline: **explore** (< 50 %), **converge** (50–80 %), **secure** (80–95 %), **submit now** (≥ 95 %), **over** (past the deadline).
- `status`, `status --brief` and the SessionStart brief show time left, the phase, the best score versus the target, and whether a checked submission exists.
- On entering **secure**, if no checked submission exists, `nextActions` says to produce one from the best attempt before anything else; starting new analysis or design tasks in **secure** or later is allowed but warned.
- Past the deadline, `score run` and `challenge submit` still work (the user may have extra time) but every output says the deadline has passed.

### Skill, command, routing
- Skill `anvilos-core:challenge-mode` (9-section standard): how to run a challenge end to end, including a safe baseline submission early, the score loop, the honesty rules and the secure phase.
- Slash command `/anvilos-core:challenge`.
- Router intent `challenge` in `routing.json` pointing at the skill.
- Eval scenario 17 (prediction challenge with a planted hardcoded-label shortcut and a malformed submission) and the matching live script `evals/orchestration/live/scenario-17.md`, generated like the others, to be run in Project 4 ("prove live behaviour").

## Left to the builder

- Module layout (`lib/challenge.mjs`, `lib/score.mjs`, commands), schema bump for the new delivery fields, and exact output wording.
- CSV parsing details (quoted fields, BOM handling) within the zero-dependency constraint.
- Guard heuristics' exact patterns per language (start with Python and JavaScript/TypeScript; other files get the language-agnostic literal checks).
- Test fixtures for each guard rule, each submission-check failure and each clock phase (with an injectable clock).

## Docs

Per DOCS-MAINTENANCE: README, ANVILOS.md, USAGE-GUIDE (new section and catalog), CLI reference, CHANGELOG, VALIDATION-REPORT, CAPABILITY-AUDIT, COMPONENT-INVENTORY, WORKFLOW-CATALOG (challenge playbook), SECURITY-MODEL (the guard is a heuristic, not proof of honesty), version 0.5.0, and the usage-guide page republished after the user's go-ahead.
