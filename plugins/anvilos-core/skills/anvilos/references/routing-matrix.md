# Anvilos Routing Matrix

The authoritative routing table is the engine data file `engine/data/routing.json`, resolved against installed capabilities by:

```bash
node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" registry route <intent> --json
```

| Intent | Primary skill | Typical agents |
|---|---|---|
| new-feature | brainstorming → requirements-engineering | product-analyst, system-architect |
| existing-app-assessment | application-audit | codebase-scout, security-reviewer, qa-architect |
| build-ui | frontend-engineering | frontend-engineer, design-system-engineer |
| build-api | backend-engineering | backend-engineer, database-architect, api-architect |
| wire-module | fullstack-wiring | fullstack-wiring-engineer |
| defect | systematic-debugging | codebase-scout, test-engineer |
| security-review | threat-modeling | threat-modeler, security-reviewer |
| quality-gate | release-quality-gates | code-reviewer, qa-architect |
| deployment | release-management | release-manager, devops-engineer |
| database-migration | database-migrations | migration-reviewer, database-architect |
| seo | seo | seo-lead |
| provider-integration | integration-engineering | mcp-architect, provider-contract-reviewer |
| visual-planning | plan-canvas | ux-design-reviewer |
| change-impact | change-impact-analysis | codebase-scout |
| retrospective | delivery-retrospective | plan-reviewer |

Use only capabilities that are installed and relevant to the actual request.
