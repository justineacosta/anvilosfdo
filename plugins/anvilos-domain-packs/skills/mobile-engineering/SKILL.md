---
name: mobile-engineering
description: >-
  Builds native or cross-platform mobile apps that work in real conditions: offline and slow networks, background and
  resume, just-in-time permissions, secure token storage, push notifications, accessibility, and staged releases through
  the app stores. Use for iOS, Android or cross-platform mobile development.
---

# Mobile Engineering

## Purpose
Ship a mobile app that stays usable on bad networks, respects the user's device and privacy, and can be updated safely given that old versions stay installed for months.

## When to use
- Building screens, navigation, state, offline behaviour or platform integrations (camera, location, notifications).
- Preparing a release or supporting several app versions against one backend.
- Fixing crashes, battery drain or sync bugs.
- Not for responsive web apps: use `anvilos-engineering:frontend-engineering`.

## Method
1. **Pick the stack** by team and needs (native Swift/Kotlin, or a cross-platform framework), with minimum OS versions stated.
2. **Design for the network:** local-first state for core features, a sync queue for writes, retries with backoff, and clear offline and error states.
3. **Handle the lifecycle:** state restored after the app is backgrounded or killed; long work moved to the platform's background mechanisms.
4. **Ask for permissions just in time,** with an explanation before the system prompt, and keep the app usable when the user says no.
5. **Store secrets correctly:** tokens in the Keychain or Keystore; no API secrets in the app bundle (anything shipped can be extracted).
6. **Plan push notifications:** opt-in, the user's preferences respected, and deep links that work from a cold start.
7. **Build accessibility in:** labels for screen readers, dynamic text sizes, sufficient contrast and touch targets.
8. **Version the API contract:** the backend supports the oldest app version still in use; add a minimum-version check with an upgrade prompt.
9. **Release in stages:** internal testing, beta, then a phased rollout with crash monitoring, and a way to turn features off remotely.

## Decision rules
- **The bundle is public:** nothing secret ships inside the app.
- **Old versions live on:** never break the API for installed versions without a forced-upgrade plan.
- **Offline is a state to design,** not an error.
- **Permissions are optional for the user;** the app degrades gracefully.
- **Store submissions and signing keys are the user's to handle.**

## Checklist
- [ ] Stack and minimum OS versions stated.
- [ ] Offline, slow-network and error states designed and tested.
- [ ] State survives backgrounding and process death.
- [ ] Just-in-time permissions with graceful denial.
- [ ] Tokens in secure storage; no secrets in the bundle.
- [ ] Accessibility labels, text scaling and touch targets.
- [ ] API compatible with supported versions; staged rollout with crash monitoring.

## Anti-patterns
- **API keys in the app config** "because it's compiled".
- **Asking for every permission at launch.**
- **Spinners forever** when offline.
- **Breaking API changes** that crash last month's version.
- **Releasing to 100% of users at once.**

## Verification and evidence
- Run unit and UI tests on the available simulators or devices via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`, naming the platforms and OS versions.
- Test offline and permission-denied paths explicitly and record them.
- Store submission and signing are performed by the user; report builds as produced, not as published.

## Example
A field-inspection app: inspections are saved locally and queued for sync, so inspectors can work in basements without signal; the queue retries with backoff and shows "3 inspections waiting to sync". Camera permission is requested when the inspector first taps "Add photo", and denial still allows text notes. The auth token is in the Keychain or Keystore. The backend keeps accepting the previous API version, and a minimum-version check prompts users on versions older than 2.3.

## Handoffs
- Shared UI and frontend patterns → `anvilos-engineering:frontend-engineering`.
- API contracts and versioning → `anvilos-engineering:api-contract-design`.
- Accessibility → `anvilos-quality:accessibility-audit`.
- Mobile implementation agent → `anvilos-domain-packs:mobile-engineer`.
