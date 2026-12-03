---
description: Discover the project and produce an evidence-backed discovery report (the spec's "discover").
argument-hint: "[scope]"
---

For: $ARGUMENTS

1. Run `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" project discover` and `registry scan`.
2. Use the `application-audit` skill to map routes, screens, modules, forms, APIs, entities, permissions, tests, CI and operational gaps.
3. Produce a prioritized, evidence-backed Discovery Report. With an active delivery, register it with `artifact add` (type `discovery-report`) and record risks with `risk add`.

Read-only: change nothing in the application.
