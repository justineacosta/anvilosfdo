---
name: systematic-debugging
description: >-
  Finds the root cause of a bug through evidence: reproduce, isolate, form and test one hypothesis at a time, fix the cause
  with a regression test. Use for bugs, failing tests, regressions and unexpected behaviour. Stand-alone fallback; an
  installed equivalent (for example superpowers' systematic-debugging) is preferred.
---

# Systematic Debugging

## Purpose
Fix the actual cause of a defect, proven by a test that failed before the fix and passes after, instead of patching symptoms.

## Fallback
When an installed equivalent exists (for example superpowers' skill of the same name), the registry prefers it and this skill should not be used. This is the stand-alone method for environments without it.

## Method
1. **Reproduce reliably:** capture the exact input, environment and steps; turn them into a failing automated test where possible.
2. **Read the evidence:** the full error, stack trace and logs; note what changed recently (`git log`, deploys, dependency updates).
3. **Isolate:** narrow the failing area by bisecting inputs, code paths or commits (`git bisect` when a known-good version exists).
4. **Form one hypothesis at a time** and design a check that would prove it wrong; run it and record the result.
5. **Fix the root cause,** not the symptom; keep the change minimal.
6. **Prove it:** the reproducing test passes, related tests pass, and nothing else broke.
7. **Record** the cause and the fix so it isn't rediscovered.

## Checklist
- [ ] Bug reproduced; a failing test exists before the fix.
- [ ] Recent changes checked.
- [ ] Failure isolated to a specific cause, with evidence.
- [ ] Hypotheses tested one at a time and recorded.
- [ ] Fix addresses the root cause, minimal in scope.
- [ ] Reproducing test now passes; the regression suite passes.

## Verification and evidence
- Record the failing reproduction and the passing fix with the same command through the engine: `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" evidence run --task <id> --kind test -- <command>` (the failing run is recorded too).
- A task completes only with passing evidence recorded after the last change.

## Handoffs
- Writing the regression test → `anvilos-core:test-driven-development`.
- What else the fix could affect → `anvilos-quality:regression-analysis`.
- Production incidents → `anvilos-operations:incident-response`.
