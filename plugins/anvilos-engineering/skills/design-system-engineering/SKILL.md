---
name: design-system-engineering
description: >-
  Builds and governs the design system: semantic design tokens, theming (including dark mode), reusable components with clear
  APIs and states, and usage rules, including converting Claude Design tokens into the project's theme. Use when establishing,
  extending or auditing tokens and shared components.
---

# Design System Engineering

## Purpose
Give every screen the same building blocks: tokens for decisions (colour, type, spacing, radius, shadow, motion) and components with consistent APIs, states and accessibility, so product teams don't reinvent them.

## When to use
- Starting a design system or theme, or adding dark mode.
- A component is needed by more than one screen, or variants are drifting.
- Converting a Claude Design canvas's tokens and components into the codebase.
- Not for building one specific screen: use `anvilos-engineering:frontend-engineering`.

## Method
1. **Inventory what exists:** current tokens or CSS variables, components, and visual drift (near-duplicate colours, ad-hoc spacing).
2. **Define tokens in two tiers:** primitive values (the palette, the spacing scale) and **semantic** tokens that describe use (`color-foreground-default`, `color-surface`, `space-md`). Components use semantic tokens only.
3. **Theme by swapping semantic values** (light/dark, brand) without touching components.
4. **Design component APIs:** a small set of props expressing variants (`variant`, `size`, `tone`), with sensible defaults; composition over many boolean flags.
5. **Cover all states** for each component: default, hover, focus-visible, active, disabled, loading, error, and long or empty content.
6. **Bake in accessibility:** semantic elements, focus styles, contrast that passes in every theme, and keyboard behaviour.
7. **Document usage:** when to use each component and variant, with do and don't examples.
8. **Migrate gradually:** replace one-off styles with tokens and components as screens are touched.

## Decision rules
- **Components consume semantic tokens, never raw values.**
- **A new variant must be needed by at least two screens;** otherwise compose existing pieces.
- **Every theme passes contrast** for text (4.5:1) and UI boundaries (3:1).
- **Breaking component API changes** need a migration note and a version bump of the shared package if one exists.
- **From Claude Design:** convert tokens with the engine's `design tokens` command; don't hand-copy values.

## Checklist
- [ ] Primitive and semantic token tiers defined.
- [ ] Components use semantic tokens only.
- [ ] Themes switch by token values alone.
- [ ] Every component covers all interactive and content states.
- [ ] Focus-visible styles and contrast pass in every theme.
- [ ] Usage documented with examples.
- [ ] Old one-off styles mapped to tokens.

## Anti-patterns
- **Tokens named after values** (`blue-500` used directly in components).
- **Prop explosion:** dozens of booleans instead of variants and composition.
- **Components without focus or disabled states.**
- **Copying a design tool's values by hand** and letting them drift.
- **Forking components per screen.**

## Verification and evidence
- Run component tests (including accessibility assertions where available) via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- For a Claude Design handoff, generate theme files via `anvilos-core:delivery-orchestrator`: `design tokens --format css|json|tailwind --out <path>`.
- Record visual or contrast checks as evidence (`evidence record`, kind `manual`, gate `accessibility`).

## Example
The canvas uses `color-primary` (#cc785c light, #e08a6e dark). `design tokens --format css --out src/theme/tokens.css` writes both themes. Components reference `var(--color-primary)` through semantic aliases (`--button-background-primary`). A `Tag` component is added with a `tone` prop (`neutral`, `success`, `warning`, `danger`) mapped to semantic tokens, with tests for each tone's contrast.

## Handoffs
- Screen implementation → `anvilos-engineering:frontend-engineering`.
- Claude Design canvases → `anvilos-engineering:claude-design-handoff`.
- Accessibility audit → `anvilos-quality:accessibility-audit`.
- Implementation agent → `anvilos-engineering:design-system-engineer`.
