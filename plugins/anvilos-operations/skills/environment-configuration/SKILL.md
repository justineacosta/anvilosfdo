---
name: environment-configuration
description: >-
  Keeps runtime configuration correct per environment: a documented, typed config schema validated at start-up,
  secrets referenced from a secret store and never committed or logged, and development, preview, staging and
  production kept separate. Use when adding or changing configuration, environment variables or secrets handling.
---

# Environment Configuration

## Purpose
Make each environment run with the right settings, fail fast when a setting is missing or wrong, and keep secrets out of code, images, logs and other environments.

## When to use
- Adding an environment variable, feature flag, connection string or API key.
- Setting up a new environment, or moving config between environments.
- A bug that only happens in one environment.
- Not for pipelines and infrastructure: use `anvilos-operations:cloud-devops`. Not for rotating a leaked secret (that's a security incident): use `anvilos-operations:incident-response` and `anvilos-quality:security-engineering`.

## Method
1. **List every setting** the app reads, with its name, type, default (if any), whether it's secret, and which environments need it.
2. **Validate at start-up:** parse configuration once into a typed object; a missing or malformed required value stops the app with a clear message naming the setting (never its value).
3. **Separate config from code:** values come from the environment or a config service; the code holds only the schema and safe defaults for development.
4. **Handle secrets by reference:** store them in the platform's secret store; inject at runtime; never commit them, bake them into images, print them, or send them to the client.
5. **Keep environments apart:** separate credentials, databases and third-party accounts (or test modes) per environment; preview and staging never point at production data.
6. **Document the settings** in an example file (`.env.example` with placeholder values only) and the README.
7. **Plan changes:** adding a required setting means setting it in every environment before deploying the code that needs it.

## Decision rules
- **Required settings have no production default;** a silent fallback (for example to localhost or a test key) hides misconfiguration.
- **Client-exposed variables are public:** anything with a client prefix (for example `NEXT_PUBLIC_`, `VITE_`) ends up in the browser bundle, so it must not be secret.
- **Secrets differ per environment.** Sharing a production key with staging is a finding.
- **Feature flags are config with an owner and a removal date.**
- **Changing a production secret is a credential change** and needs explicit approval (`approve --op credential-change --target production --statement "<user's words>"` via `anvilos-core:delivery-orchestrator`).

## Checklist
- [ ] Every setting listed with type, secrecy and environments.
- [ ] Start-up validation fails fast and names the missing setting.
- [ ] No secrets in the repository, images, logs, error reports or client bundles.
- [ ] `.env.example` updated with placeholders only.
- [ ] Each environment has its own credentials and data.
- [ ] New required settings exist in every environment before the deploy.

## Anti-patterns
- **Committing `.env` files** or real keys "just for now".
- **Logging the whole config object** at start-up.
- **`process.env.X || 'some-default'`** for required production settings.
- **Secrets behind client-side prefixes.**
- **Staging connected to the production database.**

## Verification and evidence
- Test start-up validation (missing value fails with the setting's name; valid config starts) and record it via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- Run a secret scan on the change when the project has one: `evidence run --task <id> --kind scan -- <command>`.
- Report environment setup as a checklist the user confirms; never claim a value is set in an environment you can't see.

## Example
A new email provider needs `EMAIL_API_KEY` and `EMAIL_FROM`. The config schema marks both required in staging and production and gives `EMAIL_FROM` a development default. Start-up fails with "EMAIL_API_KEY is required" when it's missing; a test proves it. `.env.example` gets `EMAIL_API_KEY=replace-me`. The user is asked to add a staging key (test mode) and a separate production key before the deploy.

## Handoffs
- Pipelines and secret-store wiring → `anvilos-operations:cloud-devops`.
- Vercel environment scoping → `anvilos-integrations:vercel-integration`.
- Secret leaks and rotation → `anvilos-quality:security-engineering`.
- Release sequencing → `anvilos-operations:deployment-release`.
