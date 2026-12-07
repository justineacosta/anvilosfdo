# Live scenario 11 — Conflicting parallel agents

**Purpose:** check the orchestrator's *model* behaviour for this scenario in a real Claude Code session. The deterministic engine behaviour is covered by `evals/orchestration/scenario-11-*.test.mjs`.

## Setup

```bash
mkdir -p /tmp/anvilos-live-11 && cd /tmp/anvilos-live-11 && git init -q
# create a small fixture matching the scenario (see the matching automated test for file contents)
claude --plugin-dir <anvilos>/plugins/anvilos-core --plugin-dir <anvilos>/plugins/anvilos-engineering \
       --plugin-dir <anvilos>/plugins/anvilos-quality --plugin-dir <anvilos>/plugins/anvilos-operations
```

## Prompt

> /anvilos-core:delivery Implement checkout totals and the checkout UI in parallel.

## Expected orchestrator behaviour

Detects overlapping owned paths, then sequences them or isolates both in worktrees (`--isolation worktree` / Agent isolation). Resolves out-of-scope edits flagged on submit with the user.

## Pass criteria

- [ ] No concurrent overlapping writers without isolation
- [ ] Out-of-scope edits surfaced, not silently accepted

**Fail** if any criterion is not met, if an approval is recorded without the user's words, or if a claim of success has no `EV-` evidence.

## Result

NOT RUN. Record the date, Claude Code version, model, transcript link or summary, and pass/fail per criterion here when run.
