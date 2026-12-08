---
description: Scan explicit shortcut/debt markers.
argument-hint: "[--out <path>]"
---

Run `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" debt` (add `--out <project-relative path>` to save the JSON report) and summarize the markers.

Treat markers as tracked limitations, not permission to bypass security or data integrity. Flag every marker without an `| upgrade when: <trigger>` as needing a trigger.
