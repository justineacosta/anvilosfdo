---
name: github-integration
description: >-
  Builds GitHub automation safely: Actions workflows with least-privilege permissions and SHA-pinned actions, GitHub
  Apps or tokens with minimum scopes, verified webhooks, and API clients that respect rate limits. Never pushes,
  merges or changes repository settings without the user's approval. Use for GitHub Actions, apps, webhooks and API work.
---

# GitHub Integration

## Purpose
Automate GitHub work (CI, pull-request checks, issue workflows, bots) without giving automation more power than it needs or exposing secrets.

## When to use
- Writing or changing GitHub Actions workflows.
- Building a GitHub App, bot or webhook receiver, or calling the GitHub API.
- Automating pull requests, checks, labels, releases or issues.
- Not for general CI/CD design across platforms: use `anvilos-operations:cloud-devops`. Not for webhook design in general: use `anvilos-integrations:webhook-engineering`.

## Method
1. **Discover what's available:** whether the `gh` CLI or a GitHub connector is present and authenticated (`anvilos-integrations:tool-discovery`); never assume.
2. **Set least privilege:** a top-level `permissions: contents: read` in each workflow, raised per job only where needed (for example `pull-requests: write` for a labeller).
3. **Pin third-party actions to a full commit SHA** (with the version in a comment), and keep them updated with a dependency bot.
4. **Protect secrets:** `pull_request` (not `pull_request_target`) for untrusted code; never echo secrets; use environment protection rules for deploy secrets; prefer OIDC to long-lived cloud keys.
5. **Avoid script injection:** pass untrusted values (issue titles, branch names, PR bodies) through environment variables, never directly into `run:` with `${{ }}`.
6. **Apps and tokens:** a GitHub App with fine-grained permissions over a personal token; minimum repository access.
7. **Webhooks:** verify `X-Hub-Signature-256` with a constant-time comparison, deduplicate by `X-GitHub-Delivery`, and respond quickly while doing slow work in the background.
8. **API clients:** paginate, honour rate-limit headers and `Retry-After`, and use conditional requests where helpful.

## Decision rules
- **Pushing, merging, force-pushing, deleting branches, creating releases or changing settings and branch protection are the user's decisions;** ask first, and record operation approvals via `anvilos-core:delivery-orchestrator` (`approve --op force-push|publish|external-write --target <repo> --statement "<user's words>"`).
- **`pull_request_target` with a checkout of the PR's code is a critical finding.**
- **`${{ github.event.* }}` inside `run:` is an injection risk.**
- **Workflow permissions default to read;** write is justified per job.
- **Tags move; SHAs don't.**

## Checklist
- [ ] Workflows declare minimal `permissions:`.
- [ ] Third-party actions pinned to full SHAs.
- [ ] No secrets reachable from untrusted pull requests.
- [ ] Untrusted inputs passed via environment variables.
- [ ] Webhook signatures verified and deliveries deduplicated.
- [ ] API calls paginate and respect rate limits.
- [ ] Repository-changing actions approved by the user.

## Anti-patterns
- **`permissions: write-all`** or omitted permissions on a repository whose default token is write.
- **`uses: some/action@main`.**
- **Personal access tokens with full `repo` scope** for a bot.
- **Echoing secrets "to debug"** (masking isn't a guarantee).
- **An agent pushing directly to `main`.**

## Verification and evidence
- Validate workflow syntax locally where a linter exists (for example `actionlint`), recorded via `anvilos-core:delivery-orchestrator` as `evidence run --task <id> --kind lint -- <command>`.
- Verify the workflow with a real run on the pull request and report the observed result.
- Test webhook handling with recorded payloads: `evidence run --task <id> --kind test -- <command>`.

## Example
A workflow labels pull requests by changed paths. It runs on `pull_request`, sets `permissions: contents: read` at the top and `pull-requests: write` on the labelling job only, pins the labeller action to a full SHA, and reads no secrets. The first run on the pull request applies the "docs" label as expected; the result is reported from the run log.

## Handoffs
- Pipelines and deployment → `anvilos-operations:cloud-devops`.
- Webhook design → `anvilos-integrations:webhook-engineering`.
- Supply-chain review of actions → `anvilos-quality:dependency-supply-chain`.
- GitHub implementation agent → `anvilos-integrations:github-integration-engineer`.
