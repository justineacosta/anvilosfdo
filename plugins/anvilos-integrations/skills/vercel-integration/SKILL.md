---
name: vercel-integration
description: >-
  Sets up Vercel projects safely: environment variables scoped to development, preview and production, no secrets in
  client-exposed variables, previews kept away from production data, function runtime, region and caching settings,
  and deployment verification. Never deploys or promotes to production without approval. Use for Vercel-hosted apps.
---

# Vercel Integration

## Purpose
Deploy to Vercel with each environment correctly configured, previews that can't touch production, and production releases that only happen when the user says so.

## When to use
- Linking a repository to Vercel or changing project settings.
- Adding or changing environment variables, domains, rewrites, headers or caching.
- Choosing function runtime, region or limits.
- Not for general configuration design: use `anvilos-operations:environment-configuration`. Not for release decisions: use `anvilos-operations:deployment-release`.

## Method
1. **Discover the setup:** whether the Vercel CLI is installed and linked (`vercel --version`, `vercel whoami`), the framework, and the project's environments.
2. **Scope every variable** to the environments that need it: development, preview, production. Production secrets are production-only.
3. **Check client exposure:** framework public prefixes (for example `NEXT_PUBLIC_`) are bundled into the browser, so they never hold secrets.
4. **Separate preview from production:** previews use test-mode provider keys and a non-production database; protect previews (deployment protection) when they show unreleased or private data.
5. **Configure runtime:** function region near the database, memory and duration limits that fit the workload, and Edge versus Node runtime chosen by the libraries in use.
6. **Set caching deliberately:** `Cache-Control` for static and ISR pages; never cache personalised responses publicly.
7. **Verify each deployment:** build logs, a smoke check of key routes on the deployment URL, and function logs for errors.
8. **Production:** promoting or deploying to production needs `approve --op deploy --target production --statement "<user's words>"` via `anvilos-core:delivery-orchestrator`; then the user or release manager runs it.

## Decision rules
- **Values are never read or printed;** work with variable names and scopes only.
- **A secret in a public-prefixed variable is a critical finding.**
- **Preview deployments connected to production data are a finding.**
- **Region follows the data:** functions far from their database add latency to every query.
- **Rollback is promoting the previous deployment;** know which one before releasing.
- **Changing a hosted project is an external write:** adding or changing environment variables, domains or project settings needs `approve --op external-write --target <env> --statement "<user's words>"` via `anvilos-core:delivery-orchestrator`, and setting or rotating a production secret needs `approve --op credential-change --target production --statement "<user's words>"`. The user or release manager applies the change.

## Checklist
- [ ] Variables scoped per environment; production secrets production-only.
- [ ] No secrets in client-exposed variables.
- [ ] Previews use non-production data and test keys; protected if sensitive.
- [ ] Runtime, region and limits chosen deliberately.
- [ ] Caching headers safe for personalised content.
- [ ] Deployment smoke-checked; production deploy approved.

## Anti-patterns
- **"All environments"** for every variable.
- **`vercel --prod` from a laptop** without approval.
- **Publicly cached pages with user data.**
- **Previews hitting the production database** "because it's easier".
- **Copying production secrets into preview** to make a branch work.

## Verification and evidence
- Record build and smoke checks via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind build -- <build command>` and `--kind command -- <smoke check against the deployment URL>`.
- Report environment variable scoping as names and scopes only.
- Production deploys are recorded operations with explicit approval; report the deployment URL and observed checks.

## Example
Adding Stripe to a Next.js app on Vercel: `STRIPE_SECRET_KEY` is set for production with the live key and for preview and development with the test key; `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` holds only the publishable key. Preview deployments use a staging database. The pull request's preview passes a smoke check of `/pricing` and a test-mode checkout; production waits for the user's deploy approval.

## Handoffs
- Configuration and secrets design → `anvilos-operations:environment-configuration`.
- Release process and rollback → `anvilos-operations:deployment-release`.
- Performance and caching → `anvilos-quality:performance-engineering`.
- Vercel review agent → `anvilos-integrations:vercel-integration-specialist`.
