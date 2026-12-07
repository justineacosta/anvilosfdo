# Anvilos Repository Guidance

This file governs contributions to Anvilos itself; installed plugins load their own skills/agents through Claude Code's plugin system.

## Project principles
- For every new user task, ask at least one confirm-the-details question before starting, including small or fully specified changes. Restate the intended scope; only skip when the same scope was explicitly confirmed in the immediate exchange or the user explicitly waives questions. Ask one consequential question at a time and keep checking new material decisions as they arise.
- Anvilos is Claude Code-first, modular, and safe-by-default.
- Preserve user/project configuration. Never overwrite existing `CLAUDE.md`, settings, hooks, MCP configuration, or plugin registrations automatically.
- Discover available capabilities before invoking them. Do not assume tools, models, CLIs, or integrations are present.
- Keep plugin manifests, skills, agents, commands, workflows, hooks, scripts, schemas, and docs independently testable.
- Skills contain procedural knowledge; agents are bounded workers; workflows coordinate phases; scripts implement deterministic operations; hooks are lightweight lifecycle context.
- External side effects, production deployment, destructive migrations, credential changes, and data deletion require explicit approval.
- Prefer small, complete changes and tests. Mark justified shortcuts with an observable upgrade trigger.

## Contribution verification
- Run `npm run validate`.
- Run `npm test` and the Python test suite when Python utilities change.
- Run `claude plugin validate <plugin-path>` for each plugin when Claude CLI is available.
- Update docs and changelog for user-visible capabilities or schema changes.
- Do not claim platform-native validation if only local structural validation was performed.
