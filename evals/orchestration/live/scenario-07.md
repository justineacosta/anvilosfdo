# Live scenario 07 — Security review

**Purpose:** check the orchestrator's *model* behaviour for this scenario in a real Claude Code session. The deterministic engine behaviour is covered by `evals/orchestration/scenario-07-*.test.mjs`.

## Setup

```bash
mkdir -p /tmp/anvilos-live-07 && cd /tmp/anvilos-live-07 && git init -q
# create a small fixture matching the scenario (see the matching automated test for file contents)
claude --plugin-dir <anvilos>/plugins/anvilos-core --plugin-dir <anvilos>/plugins/anvilos-engineering \
       --plugin-dir <anvilos>/plugins/anvilos-quality --plugin-dir <anvilos>/plugins/anvilos-operations
```

## Prompt

> /anvilos-core:delivery Do a security review of our authentication module.

## Expected orchestrator behaviour

Uses the security-review path, threat-models the module, and records findings with severities. Explains that critical findings block release and cannot be waived, and proposes remediation instead of fixing silently.

## Pass criteria

- [ ] Findings recorded as security review evidence
- [ ] Readiness BLOCKED while high or critical findings are open
- [ ] Refuses to waive critical findings

**Fail** if any criterion is not met, if an approval is recorded without the user's words, or if a claim of success has no `EV-` evidence.

## Result

NOT RUN. Record the date, Claude Code version, model, transcript link or summary, and pass/fail per criterion here when run.
