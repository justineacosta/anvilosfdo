---
name: security-engineering
description: >-
  Reviews and hardens application security: authentication, authorization, input handling, secrets, session and data exposure,
  with findings recorded as security review evidence. Use when a change touches auth, user input, data access, secrets, file
  handling, webhooks or external calls, or when the security quality gate is required.
---

# Security Engineering

## Purpose
Find and fix exploitable weaknesses in the change under review, and record what was checked so the `security` quality gate reflects real evidence rather than a checklist claim.

## When to use
- A delivery's layers include `auth`, `api`, `backend`, `data` or `db`, or risk is high/critical (the engine then requires the `security` gate).
- A change adds an endpoint, form, upload, webhook, query, permission rule, token, or third-party call.
- Not for system-wide threat discovery before design: use `anvilos-quality:threat-modeling` first, then this skill per change.
- Not for dependency advisories: use `anvilos-quality:dependency-supply-chain`.

## Method
1. **Map the attack surface of the change.** List every new or changed entry point (route, handler, job, webhook, CLI), the data it accepts, who can call it, and what it can read or write.
2. **Authentication.** Confirm every non-public entry point requires authentication server-side, and that sessions/tokens are validated (signature, expiry, audience) on each request.
3. **Authorization.** For each operation, check the server enforces *who may act on which record*: ownership, role, tenant. Look for IDs taken from the request without an ownership check (IDOR).
4. **Input handling.** Trace each input to its sink. Queries use parameters, not string building; HTML output is encoded by the framework; file paths are resolved and confined; uploads are checked for type and size; deserialisation of untrusted data is avoided.
5. **Secrets and sensitive data.** No secrets in code, logs, client bundles or error messages; secrets come from the environment or a secret store; sensitive fields are excluded from responses and logs.
6. **Outbound calls and webhooks.** Verify webhook signatures and timestamps; restrict server-side fetches to allowed hosts (SSRF); set timeouts.
7. **Abuse resistance.** Rate limits or quotas on authentication, expensive and enumerable endpoints; generic errors on login and reset flows.
8. **Prove it.** Add or run tests for the access-control and validation paths you checked (a forbidden request returns 403/404, a malformed input is rejected).
9. **Record findings** with severity, file:line evidence and a recommended fix.

## Decision rules
- **Deny by default:** if an authorization rule is missing or ambiguous, treat it as a finding, not an assumption.
- **Severity:** *critical* = unauthenticated access to other users' data, remote code execution, or secret exposure; *high* = authorization bypass for authenticated users, stored injection, missing webhook verification; *medium* = missing rate limits, verbose errors, weak session settings; *low/info* = hardening suggestions.
- **Client-side checks never count** as authorization or validation.
- **Prefer framework defaults** (ORM parameterisation, template auto-escaping, built-in CSRF protection) over custom code; flag any place that bypasses them.
- A critical finding blocks release and **cannot be waived** (the engine refuses `approve --waiver security` while a critical finding is open).

## Checklist
- [ ] Every new entry point requires authentication server-side (or is deliberately public and documented).
- [ ] Every record access checks ownership, role or tenant on the server.
- [ ] All queries are parameterised; no string-built SQL/NoSQL/shell commands.
- [ ] Output encoding is automatic; no raw HTML from user input.
- [ ] File paths and uploads are confined, typed and size-limited.
- [ ] No secrets in code, logs, responses or client bundles.
- [ ] Webhooks verify signatures; server-side fetches are host-restricted with timeouts.
- [ ] Rate limits on login, reset and expensive endpoints.
- [ ] Tests cover forbidden access and invalid input.

## Anti-patterns
- **"The UI hides the button"** as authorization: enforce on the server.
- **Trusting IDs from the request** without an ownership check: always scope queries to the caller.
- **Logging full request bodies or tokens** for debugging: log identifiers, not payloads.
- **Rolling your own crypto or token format:** use the platform's vetted libraries.
- **Catch-all error messages that leak stack traces or SQL:** return generic errors, log details server-side.
- **Marking a checklist as a security review:** findings need evidence; say which checks were not performed.

## Verification and evidence
- Run the project's test suite and any security-focused tests through the orchestrator: via `anvilos-core:delivery-orchestrator`, `evidence run --task <id> --kind test -- <test command>`.
- Run available static analysis or secret scanning as `--kind scan` (for example the project's configured linter rules or a secret scanner); never claim a scan that did not run.
- Record the review via `anvilos-core:delivery-orchestrator`: `evidence record` with `kind: "review"`, `gate: "security"`, `producedBy` = the reviewer (never the task owner), `relatesTo` = the reviewed tasks, and `findings[]` (title, severity, status `open`, evidence `file:line`, recommendation).
- Open high/critical findings make the security gate FAILED; medium findings warn.

## Example
A task adds `GET /api/invoices/:id`. Review finds the handler loads the invoice by `id` without checking `invoice.accountId === session.accountId`. Finding: *high*, "IDOR on invoice read", evidence `src/routes/invoices.ts:42`, recommendation "scope the query by the session's account and return 404 when not found". A test is added: a second account's request returns 404. The review is recorded with `gate: security`; once fixed, the finding is marked resolved with `evidence finding <EV-id> <EV-id-F1> --status resolved`.

## Handoffs
- Systemic design risks → `anvilos-quality:threat-modeling` (agent `anvilos-quality:threat-modeler`).
- Independent review of a task → agent `anvilos-quality:security-reviewer`.
- Vulnerable dependencies → `anvilos-quality:dependency-supply-chain`.
- Personal-data handling and retention → `anvilos-quality:privacy-data-governance`.
