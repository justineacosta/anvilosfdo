# Challenge Workflow

Use for a timed challenge with a deadline and a score to beat: a predictions file scored on a hidden test set, a program judged by hidden test cases, or an app or agent judged on a rubric or demo. Follow the `anvilos-core:challenge-mode` skill; the engine commands are `challenge`, `score` and `submission` in `references/cli.md`.

## Entry criteria
- The kind (`prediction`, `algorithmic` or `system`), deadline, metric, direction and target are confirmed with the user.
- The sample submission, the output file and any off-limits files (answer keys, test labels, grader files) are known.
- The user, not Anvilos, downloads the problem data and uploads the result. Anvilos never uploads anything.

## Phases

### 1. Start the clock

`challenge start "<title>" --deadline +3h --kind prediction --metric accuracy --direction max --target 0.8 --sample <file> --output <file> --hidden <globs>`. Only the flags the user gave. The delivery is `small`, with only the `scope` gate and Q01.

### 2. Approve scope

Answer Q01, show the user the statement, rules, deadline, metric and target, and record their own words with `approve scope --statement`. The clock runs meanwhile; `challenge submit` refuses until scope is approved.

### 3. Baseline

Build the simplest honest solution, score it with `score run --task <id> -- <command>`, check the output with `submission check <file>`, and submit it with `challenge submit` before experimenting.

### 4. Score loop

Change one thing, run `score run`, read `score list`, keep or drop. A score exists only if it was produced on the current files. Run `challenge guard` after any change that touches data loading or output. A `system` challenge is judged against the rubric and recorded with `score record`.

### 5. Follow the clock

Check `status --brief` at each session start. Phases: explore (under 50% of the time), converge (50-80%), secure (80-95%), submit-now (95% and over), over. In the secure phase stop exploring and make sure a checked submission exists.

### 6. Submit and report

`challenge submit <file> --task <id>`, then `challenge report`. Tell the user which attempt was submitted and how it compares with the best. The user uploads the file.

## Gates and approvals
- `scope` approval in the user's words before any submit.
- The `challenge-integrity` quality gate is BLOCKED while an honesty-guard block is unwaived or the latest submission check failed.
- A block is waived one finding at a time with `challenge waive <G-id> --statement "<the user's words>"`; the waiver lapses when that file changes. A blanket waiver is refused.
- Extra time is recorded only with `challenge deadline <time> --statement "<the user's words>"`.

## Failure behaviour
- The honesty guard is a heuristic, not proof. Fix the cause of a block; do not write code to dodge its patterns. If the only way forward is reading hidden answers, hardcoding expected outputs or training on test data, stop and say so.
- Past the deadline `score run` and `challenge submit` still work and say the deadline passed.

## Completion record

`reports/challenge.md` in the delivery folder (from `challenge report`): settings, score timeline, dropped attempts, guard findings and waivers, the submission and time used. Skipped phases need a reason; do not mark a phase complete without evidence.
