# Test-Driven Development

## Purpose
Make every behaviour change provable: a test that failed without the change and passes with it, so the test is known to check the right thing.

## Fallback
Prefer an installed skill named `test-driven-development` (for example superpowers'). This file is the stand-alone method, loaded through `anvilos-core:engineering-methods` when none is installed.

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
- Debugging an existing failure → `systematic-debugging` (installed, else [engineering-methods](systematic-debugging.md)).
- Test infrastructure → `anvilos-quality:testing-qa`.
