---
description: Run a timed challenge (prediction, algorithmic or system) with a deadline clock, fingerprinted scores, a submission check and an honesty guard.
argument-hint: "[start | status | guard | submit | report | <challenge description>]"
---

Use the `challenge-mode` skill. Start with `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" status --brief` to see whether a challenge is active and which clock phase it is in. With no challenge, confirm the kind, deadline, metric, target, sample, output and off-limits files with the user before `challenge start`. With one, continue the score loop, or run the subcommand named in the arguments. Never upload anything, never waive a guard finding without the user's own words, and never quote a score that `score list` does not show.
