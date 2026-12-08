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
- Do not claim platform-native validation if only local structural validation was performed.

## Documentation upkeep
- Updating the documentation is part of finishing any change to this repository. Do it in the same branch, before committing the final change or opening the pull request, not as a follow-up.
- Use the change → documents matrix in `docs/anvilos/DOCS-MAINTENANCE.md`. Update every document that matches the change, or confirm it is still accurate. The set covers:
  - the front page: `README.md`, `ANVILOS.md` and the plugin READMEs;
  - the usage guide and its claude.ai web page;
  - the release records: CHANGELOG, VALIDATION-REPORT and every version field;
  - the reference docs: CLI references, CAPABILITY-AUDIT, COMPONENT-INVENTORY, AGENT-REGISTRY, WORKFLOW-CATALOG, ORCHESTRATOR, SECURITY-MODEL and the installation docs.
- Regenerate rather than hand-edit generated content:
  - `npm run docs:catalog` for the usage-guide catalog;
  - `registry audit --out docs/anvilos/CAPABILITY-AUDIT.md`;
  - `npm run docs:page` for the web page.
- When `USAGE-GUIDE.md` changes, republish the existing web page to the same slug, as described in DOCS-MAINTENANCE.md. Never create a second artifact for the guide. Republishing changes what viewers see, so confirm with the user before doing it.
- Passing drift tests do not prove the docs are current. They check versions, counts, links, the catalog and the component inventory, but not wording or examples.
- End the work with a docs report in the final message:
  - the documents updated;
  - the documents checked and left unchanged;
  - any skipped, and why.
