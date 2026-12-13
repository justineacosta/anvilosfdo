---
description: Open the Anvilos settings panel beside the chat (presets, autonomy, gates, budgets, plugins), previewed before saving.
---

Open the Anvilos settings panel by calling the `mcp__anvilos-settings__open_panel` tool, then say in one line that the panel is open and that nothing is saved until Preview and Save are pressed.

If that tool is not available, say the panel's plugin has not loaded in this session (it needs a Claude Code build with function-hook plugins and `anvilos-core` enabled; `/reload-plugins` loads it after a change) and offer `/anvilos-core:settings`, which walks through the same settings with selection menus.
