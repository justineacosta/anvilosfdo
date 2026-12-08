---
name: frontend-engineering
description: >-
  Builds user interfaces: component structure, state and data loading, forms, loading/empty/error states, accessibility,
  responsiveness and performance, using the project's design system. Use for screens, components, client-side behaviour and
  building screens from designs or a Claude Design handoff.
---

# Frontend Engineering

## Purpose
Ship interfaces that work for every user and every state (loading, empty, error, slow network, small screen, keyboard), using the project's components and tokens rather than one-off styles.

## When to use
- Building or changing screens and components.
- Implementing a design or a screen from a Claude Design canvas.
- Fixing client-side defects or performance problems.
- Not for creating the design system itself: use `anvilos-engineering:design-system-engineering`.

## Method
1. **Read the design and acceptance criteria;** list every state the screen can be in (initial, loading, empty, populated, error, partial, permission-denied).
2. **Find existing components and tokens** in the project before writing new markup or styles.
3. **Split into components** by responsibility: data-loading containers and presentational pieces; keep components small and named after what they show.
4. **Choose the state home:** local state for local UI, URL for shareable state (filters, tabs, pagination), server-cache for remote data; avoid global stores for everything.
5. **Load data deliberately:** show loading states, handle errors with retry, avoid request waterfalls, and cancel stale requests.
6. **Build accessibly from the start:** semantic elements, labels, focus management for dialogs and route changes, keyboard support.
7. **Make it responsive** from the smallest supported width upward.
8. **Test** component behaviour and the critical user journey; check bundle and render cost for heavy screens.

## Decision rules
- **Use design-system components and tokens;** new components only when none fits, and then add them to the system.
- **Every async view has loading, empty and error states.**
- **Filters, tabs and pagination belong in the URL** so views can be shared and refreshed.
- **Don't duplicate server state in a client store;** use the data-fetching layer's cache.
- **Native elements before custom widgets;** ARIA only when no native element fits.
- **Measure before optimising:** profile, then memoise or split code where it helps.

## Checklist
- [ ] All states designed and implemented (loading, empty, error, populated, permission).
- [ ] Existing components and tokens used; no hard-coded colours or spacing.
- [ ] Keyboard and screen-reader basics work; focus managed for dialogs and navigation.
- [ ] Responsive from the smallest supported width.
- [ ] Shareable UI state lives in the URL.
- [ ] Component tests and a critical-journey test.
- [ ] No console errors; reasonable bundle size for the route.

## Anti-patterns
- **Happy-path-only screens** that break on empty or error.
- **Hard-coded styles** instead of tokens.
- **Div soup with click handlers** instead of buttons and links.
- **Fetching in many nested components** causing waterfalls.
- **Global state for everything.**

## Verification and evidence
- Run component tests, type checks and builds via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test|typecheck|build -- <command>`.
- Frontend layers require the accessibility gate: request an audit (`anvilos-quality:accessibility-audit`).
- For screens from a Claude Design canvas, build against `design checklist <screen>` and expect a design-fidelity review.

## Example
Screen: order history. States: loading skeleton, empty ("No orders yet" with a link to the shop), error with retry, and a populated table. Filters (status, date range) live in the URL query. Data loads through the project's query hook with pagination; the table uses the design system's `Table` and `Tag` components. Tests: renders each state; changing a filter updates the URL and refetches. Keyboard check: filters and pagination reachable and operable.

## Handoffs
- Missing components or tokens → `anvilos-engineering:design-system-engineering`.
- Accessibility audit → `anvilos-quality:accessibility-audit` (agent `anvilos-quality:accessibility-reviewer`).
- Wiring to APIs and data → `anvilos-engineering:fullstack-wiring`.
- Implementation agent → `anvilos-engineering:frontend-engineer`.
