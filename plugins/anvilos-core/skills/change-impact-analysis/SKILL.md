---
name: change-impact-analysis
description: >-
  Answers Q03, "what will be affected?": files, APIs, data, permissions, tests and docs a change touches, with
  regression risks from engine reference facts. Use before significant changes, for /anvilos-core:impact, or on a scope
  change.
---

# Change Impact Analysis

## Procedure
1. **Pin the change.** Restate the proposed change and its targets (paths, globs, symbols, endpoints, tables). Ask one question if the targets are unclear.
2. **Collect facts.** Run `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" impact <targets…> --write --json`.
   - With an active delivery, `--write` refreshes the impact block of `reports/q03-impact.md` and records evidence.
   - Without one, drop `--write` and keep the facts for your report.
3. **Analyse.** Read the referencing code; don't stop at the reference list. Cover:
   - existing behaviour that must be preserved
   - API and schema compatibility, including breaking changes for consumers
   - data relationships and migrations
   - authentication and authorization paths
   - user workflows
   - integrations and infrastructure
   - tests that cover the area, and where coverage is missing
   - documentation that will need updating
4. **Assess risks.** Record significant ones with `risk add` (probability, impact, mitigation, owner, contingency).
5. **Write the human sections of Q03** (impacted areas, regression and compatibility concerns, required regression tests). Then run `contract answer q03 --status answered --report reports/q03-impact.md`.
6. **If this changes approved scope**, draft a change request (`cr add --input -`: description, justification, impact, effort, risk, new or removed requirements) and ask the user to approve or reject it. Don't implement unapproved scope.

## Output
- An impact summary with exact paths and evidence ids.
- Regression tests to run or add.
- Risks.
- Whether a change request is needed.

Facts the engine didn't verify are labelled as inferences.
