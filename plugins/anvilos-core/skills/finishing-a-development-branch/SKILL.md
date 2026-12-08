---
name: finishing-a-development-branch
description: >-
  Closes out finished work safely: run the full suite on the branch, confirm the base branch, then offer the user the
  choices (merge locally, push and open a pull request, or keep the branch) and carry out only what they pick, with
  cleanup that never destroys uncommitted work. Use when implementation is complete. Stand-alone fallback; an installed
  equivalent (for example superpowers' finishing-a-development-branch) is preferred.
---

# Finishing a Development Branch

## Purpose
Integrate completed work the way the user chooses, only after it's verified, and without losing anything along the way.

## Fallback
When an installed equivalent exists (for example superpowers' skill of the same name), the registry prefers it and this skill should not be used. This is the stand-alone method for environments without it.

## Method
1. **Run the full test suite** on the branch as it is now; if anything fails, report the failures and stop.
2. **Update the documentation** the project's rules require for the change, and summarise what changed.
3. **Confirm the base branch** the work forked from; ask if it isn't certain.
4. **Offer the choices:** merge into the base locally, push and open a pull request, or keep the branch as it is. Discarding the work happens only if the user explicitly asks, and then only after they confirm exactly what will be deleted.
5. **Carry out the choice:**
   - merge: update the base, merge, and run the suite again on the merged result before deleting the branch;
   - pull request: push the branch, open the PR with the project's template and the test results, and keep the worktree for feedback;
   - keep: report the branch and worktree location.
6. **Clean up safely:** remove only worktrees you created; if removal is refused because of uncommitted files, show them and ask what to do. Never force-delete or force-push on your own initiative.

## Checklist
- [ ] Full suite passed on the branch.
- [ ] Docs updated; change summarised.
- [ ] Base branch confirmed.
- [ ] User chose how to integrate.
- [ ] Merged result re-tested, or PR opened with results.
- [ ] Cleanup kept every uncommitted file.

## Verification and evidence
- Record the final suite run; inside a delivery use `node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" evidence run --task <id> --kind test -- <command>`.
- Pushing, merging and publishing are external side effects the user must ask for; force-push needs an explicit operation approval.
- Report the PR link, merge commit or branch location as observed.

## Handoffs
- Worktree cleanup → `anvilos-core:worktree-management`.
- Release after merge → `anvilos-operations:release-management`.
- Delivery closure and retrospective → `anvilos-core:delivery-retrospective`.
