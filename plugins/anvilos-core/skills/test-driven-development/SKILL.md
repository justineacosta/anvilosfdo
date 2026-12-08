---
name: test-driven-development
description: >-
  Red, green, refactor for behaviour changes: write a failing test for the behaviour, watch it fail for the right reason,
  write the minimal code to pass, then refactor with tests green. Use for features, bug fixes and refactors when tests are
  feasible. Stand-alone fallback; an installed equivalent (for example superpowers' test-driven-development) is preferred.
---

# Test-Driven Development

## Purpose
Make every behaviour change provable: a test that failed without the change and passes with it, so the test is known to check the right thing.

## Fallback
When an installed equivalent exists (for example superpowers' skill of the same name), the registry prefers it and this skill should not be used. This is the stand-alone method for environments without it.

## Method
1. **Red:** write one small test for the next behaviour, named after what should happen.
2. **Watch it fail** and confirm it fails because the behaviour is missing, not because of a typo or setup error.
3. **Green:** write the minimal code that makes it pass; no extra features.
4. **Run the suite:** the new test and the existing ones pass.
5. **Refactor** names and duplication with tests staying green.
6. **Repeat** for the next behaviour, including failure and boundary cases.

## Checklist
- [ ] Each behaviour change has a test written first.
- [ ] Each new test was seen failing for the right reason.
- [ ] Production code is minimal for the tests.
- [ ] The whole suite passes after each step.
- [ ] Tests assert behaviour through real code, not mock interactions.
- [ ] Failure and boundary cases covered.

## Verification and evidence
- Record the red and green runs through the engine: `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" evidence run --task <id> --kind test -- <command>`.
- Tasks complete only with passing evidence on current files.

## Handoffs
- Test strategy and layer choice → `anvilos-quality:testing-qa`.
- Debugging an existing failure → `anvilos-core:systematic-debugging`.
- Test infrastructure → `anvilos-quality:test-automation-engineering`.
