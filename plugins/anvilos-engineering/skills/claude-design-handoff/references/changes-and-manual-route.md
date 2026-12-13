# Canvas changes and the manual route

Loaded on demand from the claude-design-handoff skill. Engine commands are named by group; run them with the engine command from `anvilos-core:delivery-orchestrator`.

## Check for changes (full procedure)
Run this on `/anvilos-engineering:design-handoff check`, and whenever `/anvilos-core:resume` or `/anvilos-core:status` finds a linked canvas (`design status`).
1. Take a fresh snapshot with the same steps as the handoff (SKILL.md, Handoff procedure step 3), into a new scratch folder.
2. Run `design diff <snapshot>`. Summarise the changes by kind: added, removed, layout, style, copy, and tokens.
3. If anything changed (screens or the design system), the design approval is stale and the changed screens' tasks are blocked. Offer the draft: `cr add --input .anvilos/deliveries/<id>/reports/design-cr-draft.json`. It carries `designSnapshot`, and `design accept` only takes the change request created for that snapshot.
   - If the user approves the change request, run `cr approve <CR-id> --statement "<user's words>"`, then `design accept <NNN> --cr <CR-id>`, then re-approve the design gate, then rebuild and re-review the changed screens. Only the latest check can be accepted. Screens you didn't accept keep their accepted version.
   - If the user keeps the current design, run `design decline <NNN> --statement "<their words>"`.
4. A check that finds nothing keeps no copy of the canvas. If a screen goes back to its accepted version, its older pending change is resolved as reverted.
5. If the artifacts tools are unavailable, say the check **could not run**. Never report "no changes" without a fresh snapshot.

## Manual route (full procedure)
For when the artifacts tools are missing, or the canvas isn't the user's:
1. Get the canvas files into the snapshot layout (`project/canvas.json`, the screens, `project/ds/<folder>/tokens.json`), for example from an export or from the owner.
2. Write `manifest.json` by hand (the same fields as the handoff manifest). Without sha256 values, run `design import <snapshot> --unverified`. Every report and status then says "unverified".
3. Continue with the same engine commands: `design inventory`, `design tokens`, `design checklist`, and later `design diff … --unverified`.
4. With no files at all, fall back to `plan-canvas` mode B: register screenshots as `design-mockup` artifacts, write a checklist by hand, and check for changes manually.

