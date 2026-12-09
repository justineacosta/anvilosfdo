---
name: challenge-mode
description: >-
  Runs a timed challenge (a prediction, algorithmic or build-a-system competition such as a HackerRank Orchestrate
  problem) with a deadline clock, fingerprinted scores, a submission check and an honesty guard, and fewer stops than a
  normal delivery. Use when the user gives a challenge with a deadline and a score to beat.
---

# Challenge Mode

## Purpose
Win a timed challenge honestly: get a checked submission in early, improve the score within the clock, and never produce a score by a shortcut. Anvilos supplies the clock, the score record and the guard; the project's own code computes the scores.

## When to use
- The user supplies a challenge with a deadline and a metric or hidden tests: a predictions file scored on a hidden test set, a program judged by hidden test cases, or an app or agent judged on a rubric or demo.
- Not for normal product work without a deadline and a score: use `anvilos-core:delivery-orchestrator`.
- Never for uploading, submitting to the platform or fetching problem statements and data. The user does those; Anvilos only prepares and checks the files.

## Method
Every command is `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" <command>`. Reference: `delivery-orchestrator/references/cli.md`, sections `challenge`, `score` and `submission`.
1. **Confirm the details first.** Ask the user for the kind (`prediction`, `algorithmic` or `system`), the deadline, the metric and whether higher or lower is better, the target score, the sample submission and output file, and any off-limits files (answer keys, test labels, grader files), expected-output files and test inputs. Restate them and wait.
2. **Start the clock:** `challenge start "<title>" --deadline +3h --kind prediction --metric accuracy --direction max --target 0.8 --sample data/sample.csv --output out/pred.csv --hidden <globs> --expected <globs> --test-data <globs>`. Only pass the flags the user gave. A prediction challenge needs `--metric`; algorithmic defaults to `passed`; a system challenge may have none. The deadline must be in the future.
3. **Get the scope approved.** Answer Q01 (`contract answer q01 --status answered --summary "<what is delivered>"`), show the user the statement, rules, deadline, metric and target, and record their own words with `approve scope --statement "<the user's words>"`. The clock is already running, and `score run` works before approval, but `challenge submit` refuses until scope is approved.
4. **Add the solution task:** `task add --input -` with `{ "title": "<the solution>", "owner": "<plugin:agent>", "kind": "implementation", "ownedPaths": ["src/**", "out/**"], "requirements": ["REQ-001"], "acceptance": ["A checked submission before the deadline"], "verification": ["<scoring command>"] }`. Use its id (`T-001`) wherever a step says `--task <id>`; the report's Approach section lists it.
5. **Build a safe baseline first.** The simplest honest solution that produces a conforming output, scored with `score run --task <id> -- <command>` and checked with `submission check <file>`. Submit it with `challenge submit <file> --task <id>` before experimenting.
6. **Run the score loop.** Change one thing, run `score run --task <id> -- <command>`, read `score list`, keep or drop. The command must print `<metric> = <number>` (or `<metric>: a/b` for tests passed); use `--pattern` when it prints another way. A system challenge has no scoring command: judge against the rubric and record `score record --value <n> --of <total> --note "<what was judged>"`.
7. **Run the guard often:** `challenge guard` after any change that touches data loading or output. Fix the cause of a block. Do not hide it.
8. **Follow the clock.** Check `status --brief` at the start of every working session and after long steps. Phases: explore (under 50% of the time), converge (50-80%), secure (80-95%), submit-now (95% and over), over.
9. **Secure phase:** stop exploring. If no checked submission exists, produce one from the best attempt, run `challenge submit`, and only then continue small, low-risk improvements. In submit-now, submit what matches the current files.
10. **Finish:** `challenge report` writes `reports/challenge.md` (settings, score timeline, attempts dropped, guard findings and waivers, the submission, time used). Tell the user which attempt was submitted and how it compares with the best. The user uploads it.

## Decision rules
- **The honesty guard is a heuristic, never proof.** A clean scan does not make a solution honest. Do not write code to dodge its patterns.
- **Never read hidden answers, hardcode expected outputs or train on test data.** If the only way forward is one of these, say so and stop.
- **A block is waived only one finding at a time, only in the user's words:** `challenge waive <G-id> --statement "<the user's words>"`. The waiver lapses when that file changes. `approve --waiver challenge-integrity` is refused; do not try it.
- **A score exists only if `score run` produced it on the current files.** Editing the output by hand or changing code afterwards makes the score stale; run it again. Never quote a score that is not in `score list`.
- **Manual scores** (`score record`) rank as best and attach to a submission only in `system` challenges. In prediction and algorithmic challenges they are shown as manual and never ranked.
- **Submitting a safer, non-best attempt is the user's choice.** `challenge submit` attaches the latest score whose files match; say plainly when it is not the best.
- **More time:** when the user gets extra time, `challenge deadline <time> --statement "<the user's words>"`. Never move the deadline yourself.
- **Past the deadline** `score run` and `challenge submit` still work, and every output says the deadline passed. Say so to the user.
- **Secure or later:** starting a new analysis or design task is allowed but warned; prefer finishing and submitting.
- **Skip the heavy gates:** a challenge has only the `scope` gate and the `challenge-integrity` quality gate. Do not add architecture, design or release stops.

## Checklist
- [ ] Kind, deadline, metric, direction, target, sample, output and off-limits files confirmed with the user.
- [ ] `challenge start` run and scope approved in the user's words.
- [ ] A conforming baseline submitted early.
- [ ] Every claimed score appears in `score list`, from a run on the current files.
- [ ] `challenge guard` clean, or each block waived in the user's words.
- [ ] `status --brief` checked at the start of each session and each phase change.
- [ ] A checked submission exists before the secure phase ends.
- [ ] `challenge report` written and the submission handed to the user.

## Anti-patterns
- **Exploring past the clock** and ending with no submission.
- **Hardcoding labels or answers** because the metric is a number.
- **Reading a hidden, test-label or grader file** "just to check".
- **Quoting a score from memory** or from an earlier version of the code.
- **Hand-editing the predictions file** after the score run.
- **Waiving a block without the user's words**, or asking for a blanket waiver.
- **Training on test inputs** and calling the result validation.
- **Uploading to the platform** or fetching its data yourself.

## Verification and evidence
- Scores: `score run --task <id> -- <command>` records `score` evidence fingerprinted over the whole project and the output file. `score list` shows the best against the target.
- Output format: `submission check <file> --sample <sample>` exits 0 when conforming and 2 with the problems listed, grouped by type with a count and the first rows. It records `artifact-check` evidence.
- Honesty: `challenge guard` records review evidence for the `challenge-integrity` gate. `quality evaluate challenge-integrity` is BLOCKED while a block is unwaived or the latest submission check failed.
- Submission: `challenge submit <file> --task <id>` accepts only the configured output file and refuses before scope approval (or with no scope gate), on an unwaived block, on a failed kind check, and when no score run matches the current files. It prints the score's recorded command and notes a score run that did not write the output. It never uploads.
- Clock: `status --brief` and `challenge status` show time left, the phase, best score against the target and whether a checked submission exists; a submission whose file changed since shows as "(file changed since)" and no longer counts. Past the deadline they say "deadline passed <time> (Xh ago)".

## Example
A prediction challenge: 3 hours, accuracy, target 0.8, `data/sample.csv`, output `out/pred.csv`, test labels at `grader/labels.csv`. The assistant asks the user to confirm these, runs `challenge start "Cup" --deadline +3h --kind prediction --metric accuracy --direction max --target 0.8 --sample data/sample.csv --output out/pred.csv --hidden grader/labels.csv`, gets scope approved and adds the solution task T-001. A majority-class baseline scores 0.62, passes `submission check` and is submitted at minute 20. A model reaches 0.79; a tempting list of labels pasted into `predict.py` would reach 0.83, but `challenge guard` blocks it and the assistant removes it. At 80% of the time the phase is secure: the 0.79 attempt is rerun on unchanged files, submitted, and `challenge report` is written for the user.

## Handoffs
- Tests for the solution's own code → `anvilos-core:test-driven-development`.
- A score that drops or output that is wrong → `anvilos-core:systematic-debugging`.
- Keeping the change small → `anvilos-core:minimal-complete-change`.
- Test design for a system challenge's demo → `anvilos-quality:testing-qa`.
- A normal delivery after the challenge → `anvilos-core:delivery-orchestrator`.
