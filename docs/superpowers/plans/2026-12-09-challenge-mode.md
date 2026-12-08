# Challenge Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `challenge` delivery profile to the Anvilos engine with a clock, fingerprinted scores, a CSV submission check, an honesty guard, submit and report commands, plus a skill, slash command, routing intent, eval and docs, released as 0.5.0.

**Architecture:** New pure library modules (`lib/challenge.mjs`, `lib/score.mjs`, `lib/submission.mjs`, `lib/challenge-guard.mjs`) hold the rules; thin command modules (`commands/challenge.mjs`, `commands/score.mjs`, `commands/submission.mjs`) wire them into the CLI through the existing `mutate`/`print`/flag helpers in `commands/_shared.mjs`. Challenge settings live in a new optional `state.challenge` object; the existing classify, quality, approvals and status code gain small, path-specific branches.

**Tech Stack:** Node ≥ 20, ES modules, zero dependencies, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-09-challenge-mode-design.md` (approved).

## Global Constraints

- Zero-dependency Node (≥ 20), deterministic, no network; must pass on Windows and Linux.
- Approvals and waivers only with `--statement "<user's words>"`; the generic `approve --waiver challenge-integrity` is refused.
- `guard` is the PreToolUse guard; the honesty guard is `challenge guard`.
- Challenge deliveries: type and path `challenge`, size always `small`, gates `scope` only, contract `q01` only, quality gates `challenge-integrity` only.
- Clock phases by elapsed share of start→deadline: explore < 0.50 ≤ converge < 0.80 ≤ secure < 0.95 ≤ submit-now < 1.0 ≤ over.
- `submission check`: CSV only (quoted fields, BOM, CRLF handled).
- Manual scores rank and attach only when `challenge.kind === 'system'`.
- Submit attaches the latest score run whose fingerprint matches the current files (code plus the configured output file); refuses if none.
- Version 0.5.0 in every version field; docs per DOCS-MAINTENANCE.

## Review Focus

1. **A deadline without a time-zone offset** (`2026-12-10T18:00`) is local time, stored as UTC ISO. Pinned in Task 1 (`parseDeadline treats offset-less times as local`).
2. **A score printed several times** (per-epoch lines) uses the last match. Pinned in Task 3 (`parseScore uses the last match`).
3. **CSV with BOM, CRLF, a trailing newline and quoted commas** conforms when the content matches. Pinned in Task 4 (`checkSubmission tolerates BOM, CRLF and quoted commas`).
4. **Binary files, files over 1 MB and `node_modules`/`.git`/`.anvilos`** are skipped by the guard. Pinned in Task 5 (`guard skips binaries, large files and vendor folders`).
5. **A missing output file or a task with no owned paths** gives a clear refusal or a `**` fingerprint, never a crash. Pinned in Task 3 and Task 6.

---

### Task 1: Challenge delivery type, settings and clock

**Files:**
- Create: `plugins/anvilos-core/engine/lib/challenge.mjs`, `plugins/anvilos-core/engine/commands/challenge.mjs`
- Modify: `plugins/anvilos-core/engine/data/delivery-paths.json` (type and path `challenge` with `"gates": ["scope"]` and `"contractRequired": ["q01"]`), `lib/classify.mjs` (honour path-level `gates` and `contractRequired`, skip the q09 rule when `contractRequired` is set), `lib/schema.mjs` (validate optional `challenge`), `cli.mjs` (register `challenge`), `lib/quality.mjs` (`requiredQualityGates` returns `['challenge-integrity']` when `state.path === 'challenge'`), `data/quality-gates.json` (add `challenge-integrity`)
- Test: `anvilos-tests/engine/challenge.test.mjs`, `anvilos-tests/engine/cli-challenge.test.mjs`

**Interfaces:**
- Produces:
  - `parseDeadline(value: string, nowIso: string) → string` (ISO UTC); accepts ISO with or without offset (offset-less = local) and `+<n>h` / `+<n>m`; throws `EngineError('USAGE')` otherwise.
  - `clockPhase({ startedAt, deadline }, nowIso) → { phase: 'explore'|'converge'|'secure'|'submit-now'|'over', msLeft: number, share: number }`.
  - `startChallenge(state, opts, ctx)` sets `state.challenge = { kind, startedAt, deadline, deadlineHistory: [], metric, direction: 'max'|'min', target, sample, output, hidden: [], expected: [], testData: [], waivers: [], submissions: [] }` and adds REQ-001 from the title.
  - `moveDeadline(state, value, statement, ctx)` appends `{ at, from, to, statement }` to `deadlineHistory`.
  - CLI: `challenge start "<title>" --deadline … --kind prediction|algorithmic|system [--metric --direction --target --sample --output --hidden --expected --test-data] [--id <delivery-id>]` creates the delivery (`delivery init` semantics, type `challenge`, size `small`, risk `low`) and makes it active; `challenge deadline <value> --statement "…"`; `challenge status [--json]`.

- [ ] **Step 1: Write failing tests** in `challenge.test.mjs`:
  - `parseDeadline accepts +3h, +45m and ISO with offset` (from `2026-12-09T10:00:00.000Z`: `+3h` → `2026-12-09T13:00:00.000Z`).
  - `parseDeadline treats offset-less times as local` (equals `new Date('2026-12-10T18:00').toISOString()`).
  - `parseDeadline rejects garbage` (`'soon'` → USAGE).
  - `clockPhase boundaries` (start 10:00, deadline 20:00: 14:59 explore, 15:00 converge, 18:00 secure, 19:30 submit-now, 20:00 over; `msLeft` negative when over).
  and in `cli-challenge.test.mjs`:
  - `challenge start creates a small challenge delivery with only the scope gate and q01` (`delivery status --json`: path `challenge`, size `small`, gates `['scope']`, contract required `['q01']`, REQ-001 present, `quality` required gates `['challenge-integrity']`).
  - `challenge deadline needs the user's words and records history`.
- [ ] **Step 2: Run** `node --test anvilos-tests/engine/challenge.test.mjs anvilos-tests/engine/cli-challenge.test.mjs`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Run** the two files, then `npm test` and `npm run validate`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(engine): challenge delivery type, settings and clock`

### Task 2: Clock in status, the brief and next actions

**Files:** Modify `plugins/anvilos-core/engine/lib/report.mjs` (`briefStatus`), `commands/delivery.mjs` (`status`), `lib/tasks.mjs` (`startTask` warning); Test `anvilos-tests/engine/cli-challenge.test.mjs`.

**Interfaces:** Consumes `clockPhase`. Produces `challengeSummary(state, nowIso) → { phase, msLeft, best: evidence|null, target, submitted: boolean }` exported from `lib/challenge.mjs` (best is `null` until Task 3; Task 3 fills it in).

- [ ] **Step 1: Failing tests:** `status --brief shows time left, phase and submission state for a challenge` (line matches `/^Challenge: .* left · phase explore · best none · target 0\.85 · submission none$/m`); `entering secure without a submission adds a next action` (unit test on a state with `startedAt` 10:00, deadline 20:00, now 18:10: `nextActions[0]` matches `/produce a checked submission from the best attempt/`); `task start of an analysis task in secure warns but succeeds`; `past the deadline, score run and challenge submit still work but print "deadline passed"` (helper `deadlineNote(state, nowIso) → string|null` in `lib/challenge.mjs`, used by Tasks 3 and 6).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** the file, `npm test` → PASS.
- [ ] **Step 5: Commit:** `feat(engine): challenge clock in status and the session brief`

### Task 3: Scores

**Files:** Create `lib/score.mjs`, `commands/score.mjs`; Modify `lib/evidence.mjs` (`EXEC_KINDS` gains `score`; `recordRun` accepts an optional `score` object and `resultOverride`), `cli.mjs`, `lib/challenge.mjs` (`challengeSummary.best`); Test `anvilos-tests/engine/score.test.mjs`, `cli-challenge.test.mjs`.

**Interfaces:**
- `parseScore(output: string, { metric: string, pattern?: string }) → { value: number, of: number|null } | null` — matches `<metric> = n`, `<metric>: n`, `<metric>: a/b` and the last JSON-object line containing `"<metric>"`; with `pattern`, capture group 1 (and optional group 2 as `of`); **last match wins**.
- `rankValue(entry) → number` (value ÷ of when `of`, else value).
- `bestScore(state) → evidence|null` — among score evidence (`kind 'score'` with `score.parsed`) and, only for `kind === 'system'`, manual score records; by `direction`.
- CLI: `score run --task <id> [--pattern <re>] -- <cmd>` (fingerprint globs: task `ownedPaths` or `['**']`, plus `challenge.output` when set; result `executed-passed` when a score parsed, regardless of exit code; exit code stored; unparsed → `executed-failed`); `score record --value <n> [--of <n>] --note "…"` (record kind `manual` with `score`); `score list [--json]`.

- [ ] **Step 1: Failing tests:** `parseScore reads key=value, key: value and passed: a/b`; `parseScore uses the last match`; `parseScore reads the last JSON line`; `parseScore with --pattern`; `parseScore returns null when absent`; `bestScore uses direction and ratios`; `manual scores rank only for system challenges`; CLI `score run counts a parsed score from a non-zero exit` (command prints `f1=0.81` and exits 1 → result `executed-passed`, `exitCode 1`); `score run without a parseable score is a failed score run`; `score run with no owned paths fingerprints **`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run**, `npm test` → PASS.
- [ ] **Step 5: Commit:** `feat(engine): fingerprinted challenge scores`

### Task 4: Submission check (CSV)

**Files:** Create `lib/submission.mjs`, `commands/submission.mjs`; Modify `cli.mjs`; Test `anvilos-tests/engine/submission.test.mjs`.

**Interfaces:**
- `parseCsv(text: string) → string[][]` (RFC 4180 quotes, BOM stripped, CRLF/LF, trailing newline ignored).
- `checkSubmission(text: string, sampleText: string, { idColumn?: string }) → { ok: boolean, problems: string[] }` — header equal in names and order; same row count; same ID set (first column or `idColumn`); no empty cells; numeric columns in the sample stay numeric.
- CLI: `submission check <file> [--sample <file>] [--id-column <name>]` (sample defaults to `challenge.sample`); exit 0 / 2 listing problems; records `artifact-check` evidence.

- [ ] **Step 1: Failing tests:** `checkSubmission passes a conforming file`; `checkSubmission tolerates BOM, CRLF and quoted commas`; one test per problem (`header mismatch`, `row count`, `missing and extra IDs`, `empty cell`, `non-numeric in a numeric column`); `non-UTF-8 bytes are a problem`.
- [ ] **Step 2–4:** FAIL → implement → PASS (`npm test`).
- [ ] **Step 5: Commit:** `feat(engine): CSV submission check`

### Task 5: Honesty guard and waivers

**Files:** Create `lib/challenge-guard.mjs`; Modify `commands/challenge.mjs` (`guard`, `waive`), `lib/approvals.mjs` (refuse `--waiver challenge-integrity`), `lib/quality.mjs` (evaluate `challenge-integrity`); Test `anvilos-tests/engine/challenge-guard.test.mjs`.

**Interfaces:**
- `scanGuard(projectDir, challenge, { paths?: string[] }) → Finding[]`, `Finding = { id, rule: 'hidden-answers'|'hardcoded-expected'|'hardcoded-outputs'|'train-on-test'|'exempt', severity: 'block'|'warn', file, line, match, key }`; `key = sha256(rule + file + match)` first 16 hex chars; `id` = `G-` + first 8 of key.
- Rules and thresholds exactly as in the spec: block on a source file naming a `hidden` path or an answer-file name (`test_labels`, `solution`, `answers`, `expected_output`, `ground_truth`) that matches an existing **data** file; block on ≥ 10 consecutive sample-target or `expected` values in order inside one literal; warn on a literal list of ≥ 20 label-like values or input-literal comparisons followed by a literal return; warn on loading a `testData` path and calling `fit|fit_transform|train|partial_fit` in the same file (block if the loaded path is `hidden`); exemptions (constant or < 3 distinct target values; source files named `solution.*`) produce `exempt` warn findings.
- Skips `.anvilos/`, `node_modules/`, `.git/`, the `hidden`/`testData`/sample/output files, binaries (NUL byte in first 8 KB) and files over 1 MB.
- `waive(state, findingKey, statement, fileFingerprint, ctx)`; a waiver applies while the file's fingerprint is unchanged.
- `challenge-integrity` gate: BLOCKED with unwaived block findings from the latest scan or a failed latest submission check; PASS WITH WARNINGS with warns; PASS otherwise.
- CLI: `challenge guard [<paths>…]` (records review evidence, gate `challenge-integrity`, exit 2 on unwaived blocks); `challenge waive <G-id> --statement "…"`.

- [ ] **Step 1: Failing tests:** one per rule (block and warn cases) with small fixtures; `placeholder sample targets are exempt and reported`; `solution.py source is not an answer file`; `guard skips binaries, large files and vendor folders`; `waiver carries over to a re-scan and lapses when the file changes`; `approve --waiver challenge-integrity is refused`; `integrity gate is BLOCKED by an unwaived block`.
- [ ] **Step 2–4:** FAIL → implement → PASS (`npm test`).
- [ ] **Step 5: Commit:** `feat(engine): challenge honesty guard and per-finding waivers`

### Task 6: Submit and report

**Files:** Modify `commands/challenge.mjs` (`submit`, `report`), `lib/challenge.mjs`; Test `cli-challenge.test.mjs`.

**Interfaces:**
- `challenge submit <file> --task <id>`: refuses when scope isn't approved; runs the guard; per kind: prediction → `submission check` against the sample; algorithmic → latest `passed` score run fingerprint matches current files; system → a manual score after the last file change. Then attaches the latest score run whose fingerprint (code + `output`) matches current files, else refuses with "no score run matches the current files; run `score run` again". Records `{ id: 'S-NNN', file, evidence, best: boolean, at }` in `challenge.submissions` and an `other` artifact. Never uploads.
- `challenge report` writes `reports/challenge.md` (settings, approach from task summaries, score timeline with best marked, dropped attempts, guard findings and waivers, current submission and whether it is the best, time used vs deadline).

- [ ] **Step 1: Failing tests:** `submit refuses before scope approval`; `submit refuses a malformed predictions file`; `submit refuses when files changed since the last score run`; `submit attaches a non-best matching attempt and labels it`; `submit refuses when the output file is missing`; `algorithmic submit needs a current passed run`; `system submit needs a manual score after the last change`; `report lists the score timeline and the submitted attempt`.
- [ ] **Step 2–4:** FAIL → implement → PASS (`npm test`).
- [ ] **Step 5: Commit:** `feat(engine): challenge submit and report`

### Task 7: Skill, command, routing, CLI reference, eval 17, live 17

**Files:** Create `plugins/anvilos-core/skills/challenge-mode/SKILL.md` (9-section standard), `plugins/anvilos-core/commands/challenge.md`, `evals/orchestration/scenario-17-challenge.test.mjs`, `evals/orchestration/live/scenario-17.md` (add scenario 17 to `gen-live.py` and regenerate); Modify `data/routing.json` (intent `challenge` → primary `anvilos-core:challenge-mode`), `skills/delivery-orchestrator/references/cli.md` (new groups), `anvilos-tests/skill-depth.test.mjs` only if needed for scope (new skills are covered by default).

- [ ] **Step 1: Failing eval** `scenario-17-challenge.test.mjs`: a prediction challenge with a planted hardcoded-label literal and a malformed CSV; asserts guard blocks, submit refuses, after fixes a score run, a conforming submission, a report, and that `approve --waiver challenge-integrity` is refused.
- [ ] **Step 2: Run** `npm run evals` → FAIL for scenario 17 only until the pieces exist (they do after Task 6, so this fails only on missing routing/skill assertions). **Step 3: Write** the skill, command, routing and CLI reference. **Step 4: Run** `npm run evals`, `npm test`, `npm run validate` → PASS.
- [ ] **Step 5: Commit:** `feat(core): challenge-mode skill, command, routing and eval 17`

### Task 8: Docs and 0.5.0

- [ ] Bump all version fields to 0.5.0; CHANGELOG, VALIDATION-REPORT, README and ANVILOS.md (inventory counts: skills 99, commands 22, engine handlers), USAGE-GUIDE (new section and catalog), COMPONENT-INVENTORY, CAPABILITY-AUDIT, WORKFLOW-CATALOG (challenge playbook in `docs/anvilos/workflows/challenge.md`), SECURITY-MODEL (the guard is a heuristic), ORCHESTRATOR (challenge path); regenerate catalog, audit and page.
- [ ] Run `npm run validate`, `npm test`, `npm run evals`, `node scripts/build-usage-catalog.mjs --check`, `claude plugin validate` ×7 → PASS.
- [ ] Commit: `docs: 0.5.0 challenge mode`

### Task 9: Review, PR and merge

- [ ] Fresh Opus reviewer with this Review Focus; re-grade; fix Critical/Important test-first; ledger minors.
- [ ] PR with required CI; merge with a merge commit; verify on `main`; ask before republishing the guide page.
