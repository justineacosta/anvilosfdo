# Optional Integrations and Extensions

This directory records opt-in provider adapters and setup guidance. It does not install or enable any integration.

| Extension | Capability | Required user action |
|---|---|---|
| `github` | Repository, issue, PR, checks, and workflow integration | Connect GitHub app/connector or authorize CLI scopes |
| `playwright` | Browser automation and UI verification | Install/configure Playwright or connect an approved browser tool |
| `context7` | Current library/framework documentation lookup | Connect the Context7 MCP server/connector |
| `figma` | Design file inspection and handoff | Connect Figma integration and choose accessible files |
| `supabase` | Database/Auth/Storage/Edge Function integration | Connect the intended Supabase project with least privilege |
| `vercel` | Deployment and project operations | Connect Vercel and select the project/team/environment |
| `search-console` | Search performance reporting | Authorize Search Console property access and define date range |
| `analytics` | GA4/product analytics analysis | Authorize property access and agree metric definitions |
| `sentry` | Error and performance observability | Connect project/team with read-only access where possible |
| `linear` | Issue/project management | Connect workspace and approved scopes |

An extension guide must document provider version, auth scopes, data access, side effects, quotas, failure handling, and how to disconnect it. No extension may store credentials in repository files.
