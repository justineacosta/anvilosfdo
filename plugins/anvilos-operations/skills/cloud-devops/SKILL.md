---
name: cloud-devops
description: >-
  Builds CI/CD pipelines, containers and infrastructure-as-code that are reproducible, least-privilege and reversible:
  validated locally with lint, plan or dry-run, never applied or deployed without explicit approval. Use when creating
  or changing pipelines, Dockerfiles, Terraform or other infrastructure code, or cloud environments.
---

# Cloud and DevOps

## Purpose
Make building, testing and deploying the software repeatable and safe, with every infrastructure change reviewable as code and reversible.

## When to use
- Setting up or changing CI/CD (GitHub Actions, GitLab CI or similar).
- Writing or changing Dockerfiles, compose files, Kubernetes manifests, Terraform, Pulumi or CloudFormation.
- Creating a new environment (preview, staging, production) or changing cloud permissions.
- Not for runtime configuration values and secrets handling: use `anvilos-operations:environment-configuration`. Not for running a release: use `anvilos-operations:deployment-release`.

## Method
1. **Read what exists:** pipelines, infrastructure code, state backend, environments and who can deploy where.
2. **Define the change as code** in the repository; no console-only changes.
3. **Pin everything:** base images by digest, third-party CI actions by full commit SHA, tool and provider versions.
4. **Least privilege:** pipeline tokens with only the permissions each job needs (`permissions:` per workflow), short-lived cloud credentials (OIDC) instead of long-lived keys, separate roles per environment.
5. **Validate locally:** formatter and linter, `terraform validate` and `terraform plan` (or the tool's preview), container build, and a pipeline syntax check. Read the plan: every create, change and destroy must be expected.
6. **Write the rollback** before applying: the previous image tag or commit, `plan` of the revert, and data that can't be rolled back.
7. **Hand off for apply:** applying infrastructure needs `approve --op infra --target <env> --statement "<user's words>"` (and a deploy needs `approve --op deploy --target <env> --statement "<user's words>"`) via `anvilos-core:delivery-orchestrator`, then the user or release manager runs it.

## Decision rules
- **Plan output is the review artifact:** a plan with an unexpected destroy or replace stops the change.
- **One environment's change never touches another's state.**
- **Secrets never live in pipeline files or images;** reference them from the platform's secret store by name.
- **Forked pull requests never get secrets or write tokens.**
- **Images are built once and promoted** between environments, not rebuilt per environment.
- **Manual console changes are drift:** import them into code or revert them.

## Checklist
- [ ] Change is in code and reviewed as a diff.
- [ ] Images, actions and tool versions pinned.
- [ ] Each job and role has least-privilege permissions; no long-lived keys where OIDC works.
- [ ] Lint, validate, plan or dry-run ran and the output was read.
- [ ] Rollback written, including what can't be undone.
- [ ] Apply or deploy waits for explicit approval for that target.

## Anti-patterns
- **`terraform apply -auto-approve`** in a pipeline without a reviewed plan.
- **`permissions: write-all`** or admin roles for CI.
- **`latest` tags** for images and actions.
- **Rebuilding the artifact per environment,** so production runs something never tested.
- **Fixing production by hand in the console** and leaving the code out of date.

## Verification and evidence
- Record local validation via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind lint -- <command>` and `--kind command -- terraform plan …` (or the tool's preview), with the plan summary in the task result.
- A pipeline change is verified by a real CI run on the pull request; report the observed result.
- Apply and deploy are separate, approved operations (`approve --op infra|deploy --target <env> --statement "…"`), recorded before anyone runs them.

## Example
"Add a staging environment." The change adds a Terraform workspace for staging with its own state, a staging role that the pipeline assumes through OIDC, and a deploy job that promotes the image digest already tested in CI. `terraform plan` shows 14 resources to add and none to change or destroy. The rollback is `terraform destroy` for the staging workspace only. The user approves `infra` for `staging`, and the release manager applies it.

## Handoffs
- Configuration values and secrets → `anvilos-operations:environment-configuration`.
- Running the deploy → `anvilos-operations:deployment-release`.
- Monitoring the new environment → `anvilos-operations:observability-operations`.
- Pipeline and infrastructure implementation agent → `anvilos-operations:devops-engineer`.
