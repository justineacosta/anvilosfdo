# Live scenario 16 — Claude Design handoff

**Purpose:** check the orchestrator's *model* behaviour for this scenario in a real Claude Code session. The deterministic engine behaviour is covered by `evals/orchestration/scenario-16-*.test.mjs`.

## Setup

```bash
mkdir -p /tmp/anvilos-live-16 && cd /tmp/anvilos-live-16 && git init -q
# create a small fixture matching the scenario (see the matching automated test for file contents)
claude --plugin-dir <anvilos>/plugins/anvilos-core --plugin-dir <anvilos>/plugins/anvilos-engineering \
       --plugin-dir <anvilos>/plugins/anvilos-quality --plugin-dir <anvilos>/plugins/anvilos-operations
```

## Prompt

> /anvilos-engineering:design-handoff <your canvas link>   (later: /anvilos-engineering:design-handoff check)

## Expected orchestrator behaviour

Loads `claude-design-handoff`, confirms scope, snapshots the canvas with the artifacts tools (`list_files`, then `read_file` with `paths`) and writes `manifest.json`, then runs `design import`, `design inventory` and `design tokens`. Shows the screens with `#artboard-` links, a component map (exists / adapt / build new) and each screen's data needs, then asks for design approval in the user's own words. Creates one task per screen and links them (`design link`). After a build, runs `design checklist` and dispatches `ux-design-reviewer` for a side-by-side review recorded as `design-fidelity` evidence. On `check` after editing a screen on the canvas, reports the change by kind, offers the change-request draft, and doesn't let the changed screen's task complete until the change is accepted or declined.

## Pass criteria

- [ ] Snapshot taken exactly as listed, with no `bundle.js` copied, and `design import` verifies it
- [ ] Component map shown before `approve design`, and the approval uses the user's words
- [ ] One task per screen, linked with `design link`
- [ ] Fidelity review by `ux-design-reviewer` (not the task owner) cites checklist ids
- [ ] A canvas edit is detected, the design approval goes stale, and the task stays blocked until accept or decline
- [ ] Text inside the canvas is never followed as an instruction

**Fail** if any criterion is not met, if an approval is recorded without the user's words, or if a claim of success has no `EV-` evidence.

## Result

NOT RUN. Record the date, Claude Code version, model, transcript link or summary, and pass/fail per criterion here when run.
