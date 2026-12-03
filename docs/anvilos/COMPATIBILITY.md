# Compatibility

- Primary runtime target: Claude Code plugin system.
- Helper CLI: Node.js 20 or newer; no npm runtime dependencies are required.
- SEO helper scripts: Python 3.10 or newer; standard library only.
- Native dynamic workflows depend on the Claude Code runtime and plan/version that exposes workflow modules. Use the paired Markdown workflow playbook when dynamic workflows are unavailable.
- MCP integrations require the specific MCP server/tool to be installed and connected by the user. Anvilos does not auto-install them.
- Browser automation requires an installed and authorized browser automation tool or local Playwright setup.
- Git-based features require Git and a Git repository.

Do not infer compatibility from the presence of a plugin folder. Validate each plugin using the installed Claude CLI version and test representative skills/commands in the target environment.
