---
description: Analyse what a proposed change will affect (Delivery Intelligence Q03).
argument-hint: "<paths | symbols | description of the change>"
---

Use the `change-impact-analysis` skill for: $ARGUMENTS

Collect facts with `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" impact <targets> [--write]`, analyse compatibility and regression risk, record risks, and draft a change request if approved scope would change. Do not modify code.
