# External Integration Workflow

Use when connecting a third-party API, MCP server, or external tool.

## Entry criteria
- Scope and authorized project/environment are known.
- Relevant project instructions and prior decisions have been read.
- Material questions have been confirmed; do not repeat answered questions.

## Phases

### 1. Discover

Inspect provider documentation, exact tool schemas, version, pricing/quotas, scopes, and data handling.

### 2. Approve

Confirm the provider, permissions, credentials, and external side effects. Never auto-install or connect.

### 3. Contract

Define request/response types, validation, auth, timeout, retry, idempotency, and error mapping.

### 4. Implement

Use a narrow adapter and keep credentials server-side.

### 5. Test

Use sandbox or mocks appropriately; verify invalid auth, timeout, rate limits, malformed data, duplicate delivery.

### 6. Operate

Add sanitized observability, rotation guidance, failure runbook, and provider version tracking.

## Completion record

Record completed/skipped/blocked phases, approvals, decisions, artifacts, tests and actual outcomes, outstanding risks, and next owner in `.anvilos/state/` or the project's existing delivery documentation. Skipped phases need a reason. Do not mark a phase complete without evidence.
