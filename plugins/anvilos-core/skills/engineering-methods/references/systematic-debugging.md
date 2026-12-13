# Systematic Debugging

## Purpose
Fix the actual cause of a defect, proven by a test that failed before the fix and passes after, instead of patching symptoms.

## Fallback
Prefer an installed skill named `systematic-debugging` (for example superpowers'). This file is the stand-alone method, loaded through `anvilos-core:engineering-methods` when none is installed.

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
- Writing the regression test → `test-driven-development` (installed, else [engineering-methods](test-driven-development.md)).
- What else the fix could affect → `anvilos-quality:regression-analysis`.
- Production incidents → `anvilos-operations:incident-response`.
