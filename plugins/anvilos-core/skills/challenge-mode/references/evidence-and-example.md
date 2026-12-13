# Challenge evidence and a worked example

Loaded on demand from the challenge-mode skill. Every command is `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" <command>`.

## What each command records and refuses
- Scores: `score run --task <id> -- <command>` records `score` evidence fingerprinted over the whole project and the output file. `score list` shows the best against the target.
- Output format: `submission check <file> --sample <sample>` exits 0 when conforming and 2 with the problems listed, grouped by type with a count and the first rows. It records `artifact-check` evidence.
- Honesty: `challenge guard` records review evidence for the `challenge-integrity` gate. `quality evaluate challenge-integrity` is BLOCKED while a block is unwaived or the latest submission check failed.
- Submission: `challenge submit <file> --task <id>` accepts only the configured output file and refuses before scope approval (or with no scope gate), on an unwaived block, on a failed kind check, and when no score run matches the current files. It prints the score's recorded command and notes a score run that did not write the output. It never uploads.
- Clock: `status --brief` and `challenge status` show time left, the phase, best score against the target and whether a checked submission exists; a submission whose file changed since shows as "(file changed since)" and no longer counts. Past the deadline they say "deadline passed <time> (Xh ago)".

## Worked example
A prediction challenge: 3 hours, accuracy, target 0.8, `data/sample.csv`, output `out/pred.csv`, test labels at `grader/labels.csv`. The assistant asks the user to confirm these, runs `challenge start "Cup" --deadline +3h --kind prediction --metric accuracy --direction max --target 0.8 --sample data/sample.csv --output out/pred.csv --hidden grader/labels.csv`, gets scope approved and adds the solution task T-001. A majority-class baseline scores 0.62, passes `submission check` and is submitted at minute 20. A model reaches 0.79; a tempting list of labels pasted into `predict.py` would reach 0.83, but `challenge guard` blocks it and the assistant removes it. At 80% of the time the phase is secure: the 0.79 attempt is rerun on unchanged files, submitted, and `challenge report` is written for the user.

