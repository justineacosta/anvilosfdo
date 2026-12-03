# GitHub Extension

Use the GitHub connector or official CLI when available. Prefer read-only scopes for discovery. Create branches/PRs only when requested. Never merge, delete branches, change protections, or modify repository settings without explicit approval.

## Setup contract
- Confirm the integration is available in the current Claude Code environment.
- Verify exact tool/connector schemas and permission scopes.
- Request user action for connection or permission grants.
- Keep credentials in the provider's approved secure store.
- Test against a sandbox or read-only path before enabling writes.
