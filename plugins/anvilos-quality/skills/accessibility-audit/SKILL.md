---
name: accessibility-audit
description: >-
  Audits and fixes accessibility against WCAG 2.2 AA: semantics, keyboard and focus, contrast, forms, motion and responsive
  use, combining automated checks with manual testing. Use for any UI change, design review before handoff, or when the
  accessibility quality gate is required.
---

# Accessibility Audit

## Purpose
Make sure people using keyboards, screen readers, magnification or reduced motion can complete the same tasks, and record the audit so the `accessibility` quality gate reflects what was actually checked.

## When to use
- A delivery includes the `frontend` layer (the engine requires the accessibility gate unless the project config turns it off).
- A design, mockup or Claude Design canvas is reviewed before build.
- A built screen is checked against its design (alongside the design-fidelity review).
- Not for visual polish or brand consistency alone: use `anvilos-engineering:design-system-engineering`.

## Method
1. **Pick the journeys:** the main task flows on the changed screens (for example sign in, search, checkout).
2. **Run an automated scan** where available (for example axe-based tooling or the browser's accessibility audit). Treat results as leads; automated tools find only part of the issues.
3. **Keyboard pass:** complete each journey with Tab, Shift+Tab, Enter, Space, Escape and arrow keys only. Check focus is visible, order is logical, nothing traps focus, and dialogs return focus when closed.
4. **Screen-reader pass:** check headings form an outline, landmarks exist, controls have accessible names and roles, images have meaningful alternative text (or are hidden when decorative), and live updates are announced.
5. **Forms:** every input has a visible label tied to it; errors are announced, explained in text and linked to the field; required fields are indicated in text, not colour alone.
6. **Visual checks:** text contrast at least 4.5:1 (3:1 for large text and UI component boundaries); content reflows at 320 CSS px width without horizontal scrolling; text resizes to 200%; touch targets are at least 24×24 CSS px.
7. **Motion and time:** respect `prefers-reduced-motion`; no auto-playing motion over 5 seconds without a pause; no time limits without a way to extend.
8. **Record findings** with the WCAG success criterion, location, user impact and fix.

## Decision rules
- **Native HTML first:** a `<button>` beats a `div` with a click handler and ARIA; add ARIA only when no native element fits.
- **No ARIA is better than wrong ARIA:** an incorrect role or state misleads assistive technology.
- **Severity by impact:** *high* = a journey can't be completed (keyboard trap, unlabeled required field, missing focus); *medium* = possible but hard (poor contrast, confusing order); *low* = friction or best practice.
- **Colour is never the only signal** for state, errors or required fields.
- Automated "no issues" is **not** a pass on its own; the manual keyboard and screen-reader passes are required.

## Checklist
- [ ] All journeys complete with keyboard only; focus always visible.
- [ ] Logical heading outline and landmarks on each page.
- [ ] Every control has an accessible name and correct role/state.
- [ ] Images: meaningful alt text or hidden when decorative.
- [ ] Inputs have visible, associated labels; errors are announced and linked.
- [ ] Contrast meets 4.5:1 (text) and 3:1 (large text, UI boundaries).
- [ ] Reflow at 320 px, text resize to 200%, targets ≥ 24×24 px.
- [ ] Reduced-motion respected; no unannounced live changes.

## Anti-patterns
- **Clickable `div`s and `span`s:** not focusable or announced; use buttons and links.
- **Removing focus outlines** without a visible replacement.
- **Placeholder text as the label:** it disappears on input and often has poor contrast.
- **`aria-label` on everything:** overrides visible text and creates mismatches; prefer visible labels.
- **Hiding content with `display: none` that should still be read**, or leaving off-screen menus focusable.
- **Treating an automated score as compliance.**

## Verification and evidence
- Run automated checks that the project has (for example a component-test accessibility assertion or a CLI scanner) via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- Record the manual audit via `anvilos-core:delivery-orchestrator`: `evidence record` with `kind: "review"` (or `"manual"`), `gate: "accessibility"`, `producedBy` = the auditor, `relatesTo` = the tasks, and findings citing the WCAG criterion (for example "1.4.3 Contrast (Minimum)") and the location.
- The accessibility gate BLOCKS until current evidence exists; open high findings should be fixed before release.

## Example
Checkout review: the "Apply coupon" icon button has no name (screen readers say "button"), and the error "Invalid code" appears in red only, not announced. Findings: *high* 4.1.2 Name, Role, Value at `CouponForm.tsx:31` (add `aria-label="Apply coupon"` or visible text); *high* 3.3.1 Error Identification (render the error as text linked with `aria-describedby` and announce via a polite live region). Both fixed; keyboard and screen-reader passes repeated and recorded.

## Handoffs
- Independent audit of built screens → agent `anvilos-quality:accessibility-reviewer`.
- Component and token fixes → `anvilos-engineering:design-system-engineering` (agent `anvilos-engineering:design-system-engineer`).
- Screen implementation fixes → `anvilos-engineering:frontend-engineering`.
- Design-to-build comparison → `anvilos-engineering:claude-design-handoff` with agent `anvilos-engineering:ux-design-reviewer`.
