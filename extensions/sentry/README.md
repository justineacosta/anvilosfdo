# Sentry Extension

Use read-only project access for triage where possible. Sanitize stack traces and event payloads. Do not expose user identifiers or sensitive breadcrumbs in generated reports.

## Setup contract
- Confirm the integration is available in the current Claude Code environment.
- Verify exact tool/connector schemas and permission scopes.
- Request user action for connection or permission grants.
- Keep credentials in the provider's approved secure store.
- Test against a sandbox or read-only path before enabling writes.
