---
description: Set up or change Anvilos settings (presets, autonomy, gates, budgets, plugins) with a preview before saving.
argument-hint: "[section | preset <name>]"
---

Load the `anvilos-settings` skill and follow it for: $ARGUMENTS

- Every change goes through `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" config` (preview, then `apply --expect <fingerprint>`); never edit `.anvilos/config.json` or Claude Code settings files directly.
- Ask through selection menus with the recommended value first, show old → new, and save only after the user confirms.
- Scope and release gates stay on for every job size; anvilos-core stays on.
