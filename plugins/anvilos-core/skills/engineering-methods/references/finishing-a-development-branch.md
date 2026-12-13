# Finishing a Development Branch

## Purpose
Integrate completed work the way the user chooses, only after it's verified, and without losing anything along the way.

## Fallback
Prefer an installed skill named `finishing-a-development-branch` (for example superpowers'). This file is the stand-alone method, loaded through `anvilos-core:engineering-methods` when none is installed.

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
- Worktree cleanup → `worktree-management` (installed, else [engineering-methods](worktree-management.md)).
- Release after merge → `anvilos-operations:release-management`.
- Delivery closure and retrospective → `anvilos-core:delivery-retrospective`.
