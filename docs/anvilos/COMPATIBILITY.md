# Compatibility

- Primary runtime target: Claude Code plugin system.
- Helper CLI: Node.js 20 or newer; no npm runtime dependencies are required.
- SEO helper scripts: Python 3.10 or newer; standard library only.
- Native dynamic workflows depend on the Claude Code runtime and plan/version that exposes workflow modules. Use the paired Markdown workflow playbook when dynamic workflows are unavailable.
- MCP integrations require the specific MCP server/tool to be installed and connected by the user. Anvilos does not auto-install them.
- Browser automation requires an installed and authorized browser automation tool or local Playwright setup.
- Git-based features require Git and a Git repository.
- Hooks use exec form (`command` + `args`), verified on Claude Code 2.1.346. The hooks documentation gives no minimum version for `args`; an older Claude Code that ignores it may skip the hooks silently (no session brief, and the guard fails open, so the normal permission rules still apply). Update Claude Code if `/anvilos-core:status` works but the session-start brief never appears.

- The `anvilos-settings` panel is a function-hook plugin (`hooks/hooks.json` → `modules`), loaded live on Claude Code 2.1.346. No minimum version is documented. A build without function-hook plugins doesn't load it, and `/anvilos-core:settings` (a skill plus the engine's `config` command) offers the same settings everywhere.

Do not infer compatibility from the presence of a plugin folder. Validate each plugin using the installed Claude CLI version and test representative skills/commands in the target environment.
