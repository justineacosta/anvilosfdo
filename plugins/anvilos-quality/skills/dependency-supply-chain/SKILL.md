---
name: dependency-supply-chain
description: >-
  Reviews third-party dependencies and build inputs: known vulnerabilities, licences, pinning and lockfiles, provenance and
  update risk. Use when adding or upgrading dependencies, before release, or when advisories or licence questions come up.
---

# Dependency and Supply Chain

## Purpose
Keep third-party code from becoming the weakest link: know what you depend on, fix or accept known vulnerabilities deliberately, respect licences, and make builds reproducible.

## When to use
- A change adds, removes or upgrades a dependency (packages, container base images, GitHub Actions, CLI tools).
- Release preparation or a dependency-upgrade delivery.
- An advisory, licence question or suspicious package report arrives.
- Not for application-code vulnerabilities: use `anvilos-quality:security-engineering`.

## Method
1. **Inventory.** List direct dependencies from the manifests (for example `package.json`, `pyproject.toml`, `go.mod`, Dockerfiles, CI workflows) and confirm a lockfile exists and is committed.
2. **Justify new dependencies.** For each new one: what it does, why the standard library or an existing dependency won't do, maintenance signals (recent releases, issue activity, maintainers), size and transitive footprint.
3. **Check known vulnerabilities** with the ecosystem's audit tool where available (for example `npm audit`, `pip-audit`, `govulncheck`, or the platform's dependency scanning). For each finding, check whether the vulnerable code path is reachable.
4. **Check licences** of new and upgraded packages against the project's policy (permissive versus copyleft obligations); flag unknown or missing licences.
5. **Check provenance and integrity:** packages come from the expected registry, names aren't look-alikes (typosquatting), install scripts are understood, and lockfile hashes are present.
6. **Plan the update:** read the changelog for breaking changes, update in a focused change, and run the full test suite.
7. **Record** findings, decisions (fix, upgrade, replace, accept with reason) and the scan evidence.

## Decision rules
- **Fewer dependencies is a security feature;** add one only with a clear benefit.
- **Critical or high vulnerabilities in reachable code** must be fixed (upgrade, patch or replace) before release, or explicitly accepted by the user with a reason and a revisit date.
- **Unreachable or dev-only findings** can be accepted with a recorded justification.
- **Pin and lock:** commit lockfiles; pin third-party CI actions to a full commit SHA (tags can be moved) and base images to a digest.
- **One upgrade concern per change** (security fix versus major version upgrade) so failures are attributable.
- **Licence conflicts are blockers** until the user decides.

## Checklist
- [ ] Lockfiles present and committed; installs are reproducible.
- [ ] Every new dependency has a recorded justification.
- [ ] Audit tool run; each finding triaged for reachability.
- [ ] No unaccepted critical/high reachable vulnerabilities.
- [ ] Licences of new or changed packages fit the policy.
- [ ] No look-alike or unexpected-registry packages; install scripts reviewed.
- [ ] CI actions and base images pinned.
- [ ] Full test suite passed after the upgrade.

## Anti-patterns
- **Running `audit fix --force` blindly:** it can introduce breaking major upgrades.
- **Adding a large dependency for one small function.**
- **Floating versions everywhere** (`latest`, `*`, unpinned actions).
- **Ignoring dev dependencies entirely:** build tools run with your credentials.
- **Suppressing advisories without a reason or revisit date.**

## Verification and evidence
- Run the audit via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind scan -- <audit command>`. A non-zero exit is recorded as a failed scan, not hidden.
- Run the full test suite after upgrades: `evidence run --task <id> --kind test -- <test command>`.
- Record triage decisions via `anvilos-core:delivery-orchestrator`: `evidence record` with `kind: "review"`, `gate: "security"`, findings per accepted or open vulnerability.

## Example
A change adds a date library. Justification: timezone-aware recurrence that the standard library lacks; the package is actively maintained with a small footprint. The audit reports a moderate ReDoS advisory in a transitive parser used only for user-supplied date strings, which is reachable. Decision: upgrade the direct dependency to the release that pulls the fixed version; re-run audit (clean) and tests (pass); evidence recorded.

## Handoffs
- Independent audit → agent `anvilos-quality:supply-chain-auditor`.
- Application-level fixes → `anvilos-quality:security-engineering`.
- Upgrade regressions → `anvilos-quality:regression-analysis`.
- Release decision → `anvilos-quality:release-quality-gates`.
