# SDD ledger — plan: docs/superpowers/plans/2026-12-03-full-delivery-orchestrator.md
Spec: docs/superpowers/specs/2026-12-03-full-delivery-orchestrator-design.md
Setup: Ruling: execute on existing branch feat/full-delivery-orchestrator in the main working tree (no separate worktree) — owner approved this branch and the repo had nothing else in flight — cost if wrong: none (nothing on main touched).
Setup: Ruling: add `.superpowers/` to .gitignore in Task 0 — keeps the SDD ledger out of commits — cost if wrong: none.
Pre-flight:
- T1 init(flags) → T2 init(classify): T2 replaces flag-only classification; compatible.
- T2 produces contractDepth on state → T3 consumes state.contractDepth: present after plan fix.
- T5 completeTask hook point → T8 adds evidence rule: compatible.
- T6 release prerequisite consumes ctx.readiness (T8). Ruling: before T8, an absent ctx.readiness counts as unmet ("readiness not computed") — the spec forbids releasing without computed readiness — cost if wrong: none.
- T6 consumes ctx.registry (T4 scanCapabilities/findCapability): compatible.
- T7 consumes paths.fingerprint (T5): compatible.
- T8 q08 report rendering deferred to T10 renderReport: compatible.
- T12 consumes report.briefStatus (T10): compatible.
- T13/T14 consume ENGINE_CMD (T0 spike): pending T0.
Task 0: Ruling: Node 26 `node --test <dir>` does not accept directories and cmd.exe does not expand globs — added zero-dep scripts/run-tests.mjs and pointed npm test/evals at it — cost if wrong: none (plain node --test underneath).
Task 0: Ruling: added .gitattributes `* text=auto eol=lf` — core.autocrlf=true here, and the validator requires `---\n` frontmatter, so CRLF checkouts would fail validation — cost if wrong: contributors needing CRLF see LF files.
Task 0: Ruling: baseline copied from a fresh extraction of the zip (verified identical to the Downloads folder, sha256 matched) — cost if wrong: none.
Task 0: Spike result: ENGINE_CMD = node "${CLAUDE_PLUGIN_ROOT}/engine/cli.mjs" (anvilos-core only); other plugins delegate to core skills. PreToolUse ask shape works (denial in -p mode with reason).
Task 0: complete (commits 6f319ae..89ae55e, tests: bash -c 'npm run validate && npm test' → OK)
Task 1: Ruling: structured CLI input uses `--input <file|->` instead of the plan's `--json <file|->` — `--json` is already the boolean "print JSON" flag, so one flag can't mean both — cost if wrong: docs/skills must say --input (they are written in Tasks 11/13 from this ledger).
Task 1: Ruling: added lib/git.mjs (read-only git helpers) and commands/_shared.mjs (resolveDeliveryId, mutate, readJsonInput, print) beyond the plan's file list — avoids duplicating these in every handler — cost if wrong: none.
Task 1: Ruling: delivery ids also reject Windows reserved device names (CON, NUL, COM1…) — Review Focus #1 names CON — cost if wrong: none.
Task 1: complete (commits 89ae55e..4297d0d, tests: bash -c 'npm run validate && npm test' → OK)
Task 2: Ruling: added lib/data.mjs (cached JSON loader for engine/data) and store.readAnvilosJson/writeAnvilosJson for project.json — keeps store the only .anvilos writer — cost if wrong: none.
Task 2: complete (commits 4297d0d..463fb02, tests: bash -c 'npm run validate && npm test' → OK)
Task 3: Ruling: added contract.setComputed (used by quality.readiness for q08) and question(q) helper — plan named q08 as computed but no setter — cost if wrong: none.
Task 3: complete (commits 463fb02..a00a21b, tests: bash -c 'npm run validate && npm test' → OK)
Task 4: Ruling: findCapability tie-break — within the same source tier, non-Anvilos plugins win over anvilos-* — Anvilos bundles methodology skills only as fallbacks (owner decision "keep, prefer installed"), and when anvilos-core is itself installed both copies are 'installed' — cost if wrong: an external skill of the same bare name could shadow an Anvilos one; qualified names avoid it.
Task 4: Ruling: routing intents 'change-impact' uses anvilos-quality:regression-analysis until Task 13 adds anvilos-core:change-impact-analysis; 'retrospective' intent is added in Task 13 with delivery-retrospective — the routing-resolves test forbids references to skills that don't exist yet — cost if wrong: Task 13 must update routing.json.
Task 4: Ruling: added lib/markers.mjs (generated-block replace) now, shared later by report.mjs — cost if wrong: none.
Task 4: Ruling: renderAudit excludes 'installed' entries (machine-specific) so the committed audit is reproducible — cost if wrong: none.
Task 4: complete (commits a00a21b..bc3107d, tests: bash -c 'npm run validate && npm test' → OK)
Task 5: Ruling: tasks of kind analysis, design, docs and review may have empty verification (plan said analysis and docs only) — design and review tasks produce artifacts/review evidence, not commands — cost if wrong: a design task could complete without a command check (review evidence still governs gates).
Task 5: Ruling: no module-level completion hook; Task 8 adds the evidence rule directly inside completeTask (importing from evidence/quality) — a hook a caller can forget would let tasks complete unverified — cost if wrong: none.
Task 5: Ruling: writers for ownership overlap = kinds implementation, test, docs; parallel-writer limit counts implementation tasks only (per plan) — cost if wrong: test/docs writers don't count toward the limit.
Task 5: Ruling: budget limits copy every key of config.budgets.<size> (so estimatedTokens/estimatedCostUsd limits can be configured), added task cancel/list/show actions — cost if wrong: none.
Task 5: complete (commits bc3107d..98c0878, tests: bash -c 'npm run validate && npm test' → OK)
Task 6: Ruling: gatePrerequisites returns { unmet: string[], warnings: string[] } instead of string[] — the plan requires warnings (unknown registry) that must not block — cost if wrong: none.
Task 6: Ruling: verification lookup (lib/verification.mjs isTaskVerified) and release readiness (lib/readiness-hook.mjs readinessFor) are stubs returning false/null until Tasks 7/8 — release approval is therefore refused until readiness exists, matching the spec — cost if wrong: none.
Task 6: Ruling: stories are stored inline on each requirement ({id:'ST-001', text}) rather than a top-level array — schema v2 has no stories array — cost if wrong: none.
Task 6: Ruling: after an approved CR, re-approving scope also requires refreshing stale contract answers (q01/q02) — spec §3.1 "update answers as the project changes" — cost if wrong: one extra step per CR.
Task 6: complete (commits 98c0878..2c11032, tests: bash -c 'npm run validate && npm test' → OK)
Task 7: Ruling: evidence run executes the command OUTSIDE the delivery lock (fingerprint + HEAD captured before execution), then locks only to record — a long test run under the lock would block parallel agents and could exceed the 10-minute stale-lock takeover — cost if wrong: two concurrent runs could both record (each gets a distinct EV id; no data loss).
Task 7: Ruling: on Windows, .cmd/.bat shims (npm, npx, pnpm, yarn) are run via an explicit `cmd.exe /d /s /c` with arguments containing cmd metacharacters ("%^&|<>!) refused — Node refuses spawning .cmd with shell:false (CVE-2024-27980), and refusing metachars keeps the no-shell-injection guarantee — cost if wrong: such args must call the node script directly. Verified: `evidence run -- npm --version` → executed-passed.
Task 7: Ruling: stored evidence `command` and `verificationKey` are redacted too (found by the redaction test: argv itself leaked the token into delivery.json) — cost if wrong: a verification command containing a secret-looking literal won't match its evidence (unlikely and undesirable anyway).
Task 7: Ruling: review findings get ids `<EV>-F<n>` and `evidence finding <EV> <F> --status` updates them (needed for remediation flows) — records resolvedBy for audit — cost if wrong: none.
Task 7: Ruling: evidence/review entries carry an explicit `gate` field (instead of tagging gate names in relatesTo) — cleaner for quality evaluation in Task 8 — cost if wrong: none.
Task 7: Ruling: a task with empty ownedPaths fingerprints the whole project ('**') — otherwise staleness could never be detected — cost if wrong: any change anywhere marks that task's evidence stale.
Task 7: complete (commits 2c11032..8f2c969, tests: bash -c 'npm run validate && npm test' → OK)
Task 8: Ruling: commandKey moved from tasks.mjs to evidence.mjs and the completion rule lives in lib/verification.mjs (tasks → verification → evidence), avoiding an import cycle — cost if wrong: none.
Task 8: Ruling: readiness BLOCKED also on any rejected gate and on stale approvals of scope/architecture/design/implementation (plan named scope/implementation) — a stale architecture/design approval is equally a changed-baseline signal — cost if wrong: one extra re-approval.
Task 8: Ruling: readiness warns (does not downgrade) when project knowledge is missing; that warning alone does not turn APPROVED into APPROVED WITH WARNINGS — otherwise every delivery without `project discover` could never be APPROVED — cost if wrong: build gate may be silently NOT APPLICABLE; the warning is shown.
Task 8: Ruling: completeDelivery also requires delivery status in_progress — completing a paused/cancelled delivery makes no sense — cost if wrong: none.
Task 8: complete (commits 8f2c969..ba6f244, tests: bash -c 'npm run validate && npm test' → OK)
Task 9: Ruling: phase mapping for reconcile — contract q01/q02 → 00-intake, q03 → 01-discovery, q04–q07,q09 → 05-planning, q08 → 09-release, q10 → 11-improvement; gates scope → 02-requirements, architecture → 03, design → 04, implementation → 05, release → 09; tasks/unowned → 06, evidence → 07; a phase absent from the delivery's path maps to the nearest PRECEDING present phase — rework belongs where that work was done — cost if wrong: resume point one phase off.
Task 9: Ruling: impact uses `git grep --untracked -F` (falls back to a file scan without git), tokens = symbols plus basenames (sans extension) of up to 20 matched files — cost if wrong: short generic basenames (e.g. index) produce noisy references; capped at 200.
Task 9: complete (commits ba6f244..4ba9dee, tests: bash -c 'npm run validate && npm test' → OK)
Task 10: Ruling: generated blocks are named (`<!-- anvilos:generated:start report -->`, `… impact -->`); unnamed remains for the capability audit — impact --write and report render q03 share one file and would otherwise overwrite each other — cost if wrong: none.
Task 10: Ruling: `quality readiness` now also writes reports/q08-readiness.md (plan deferred this to Task 10) — cost if wrong: none.
Task 10: Ruling: human sections of each report are pre-seeded with headings from spec §3 identify-lists and the line "_To be completed by the orchestrator from verified information._" — gives the skill a fixed structure — cost if wrong: unused headings remain until edited.
Task 10: Ruling: top-level `status` is an alias of `delivery status`; `--brief` prints the ≤25-line context block — cost if wrong: none.
Task 10: complete (commits 4ba9dee..70a9564, tests: bash -c 'npm run validate && npm test' → OK)
Task 11: Ruling: root passthrough forwards ALL args after `delivery` to the engine (`anvilos.mjs delivery status` = engine `status`) — one implementation — cost if wrong: none.
Task 11: Ruling: v1 import maps phases discovery/requirements/architecture/design/plan/implementation/verification/release/handoff onto 00–11 phase ids; v1 approval markers become issues asking to re-confirm (never approvals); v1 evidence strings become 'unverified' assumptions; uppercase v1 ids require --as — cost if wrong: unmapped v1 phases recorded only as decision notes.
Task 11: Ruling: `guard` group is added in Task 12; cli.md documents it then — cost if wrong: none.
Task 11: complete (commits 70a9564..38865ce, tests: bash -c 'npm run validate && npm test' → OK)
Task 12: Ruling: sensitive patterns cover deploy (vercel/netlify --prod, fly, kubectl/helm mutations), infra (terraform/pulumi apply|up|destroy, cloud delete), publish (npm/pnpm/yarn/bun, cargo, twine, gem, gh release, docker push), migration (prisma migrate deploy|reset, supabase db push|reset, rails prod migrate, rails db:drop), destructive (DROP/TRUNCATE, git reset --hard, git clean -f, rm -rf of / ~ .. $HOME *, rmdir/del /s), force-push, secrets (.env reads except .example/.sample/.template/.dist) — cost if wrong: a dangerous command outside the list gets normal permission handling only; projects extend via config.
Task 12: Ruling: the guard also tells the user which operation approvals are recorded (e.g. deploy→staging) so a prior approval for a different target is visible — cost if wrong: none.
Task 12: complete (commits 38865ce..07ea1f4, tests: bash -c 'npm run validate && npm test' → OK)
Task 13: Ruling: plan-canvas (anvilos-engineering) names engine commands by group and runs them via the engine command of the loaded anvilos-core:delivery-orchestrator skill — per the spike, ${CLAUDE_PLUGIN_ROOT} in an engineering skill points at anvilos-engineering — the validator now rejects engine/cli.mjs references outside anvilos-core — cost if wrong: the model must load the core skill first (stated in the skill).
Task 13: Ruling: anvilos, workflow-resume and anvilos-status skills were fully rewritten (their v0.1.0 bodies were generic boilerplate); routing-matrix.md now points at engine/data/routing.json as the source of truth — cost if wrong: none.
Task 13: Ruling: status.md command's repo-root CLI reference fixed here (the Task 13 test forbids it); Task 14 rewires the rest — cost if wrong: none.
Task 13: Ruling: validator additionally requires `description` in every SKILL.md frontmatter and rejects `node scripts/anvilos.mjs` in skills/commands — cost if wrong: none.
Task 13: complete (commits 07ea1f4..b84cb43, tests: bash -c 'npm run validate && npm test' → OK)
Task 14: Ruling: quality/operations commands reach the engine via the `anvilos-core:delivery-orchestrator` skill's engine command (no engine path in those plugins), with the graceful-degradation sentence when anvilos-core is absent — per spike R1 — cost if wrong: none. Native `claude plugin validate` passed for core, quality, operations, engineering.
Task 14: complete (commits b84cb43..d06679c, tests: bash -c 'npm run validate && npm test' → OK)
Task 15: Ruling: least privilege — scouts, planners, reviewers, analysts, delivery-lead and context-curator are Read/Grep/Glob only (codebase-scout, delivery-lead, security-reviewer and context-curator lost Bash/Write); Bash kept only for read-only checks by qa-architect, workflow-state-auditor, release-manager; implementers (backend, frontend, fullstack, test-engineer) keep Edit/Write/Bash — scans and test runs belong to the orchestrator's `evidence run` so results become evidence — cost if wrong: a reviewer can't run a scanner itself and must ask the orchestrator.
Task 15: Ruling: context-curator returns proposed text instead of writing files (was Write) — avoids silent root-instruction edits (spec §43.14) — cost if wrong: one extra orchestrator step.
Task 15: Fix found during task-done check: validator constants were referenced before initialization (TDZ) and `npm test` had no validator test; added anvilos-tests/validator.test.mjs (RED→GREEN) — cost if wrong: none.
Task 15: complete (commits d06679c..fcbb812, tests: bash -c 'npm run validate && npm test' → OK)
Task 16: Ruling: scenario 13 asserts non-zero (exit 1 usage) for missing/blank --statement rather than the plan's exit 2 — a missing required flag is a usage error by the engine's exit-code contract; with a statement present, release prerequisites still refuse with exit 2 — cost if wrong: none.
Task 16: Ruling: the paused-start rule was already added in Task 5 (startTask refuses unless in_progress), so Task 16 needed no engine change — cost if wrong: none.
Task 16: Fix: test helpers placed `--json` after `--` (so it became part of the executed command); harness and fixture now insert/parse it before `--` — cost if wrong: none.
Task 16: Ruling: live scripts generated by evals/orchestration/gen-live.py (committed); all marked NOT RUN — cost if wrong: none.
Task 16: complete (commits fcbb812..3b98c5a, tests: bash -c 'npm run validate && npm test && npm run evals' → ℹ duration_ms 5508.8053)
Task 17: Ruling: DELIVERY-CONTRACT.md and CLI.md are short summaries/pointers; the canonical texts live in the plugin (references/contract.md, references/cli.md) so installed plugins carry them and docs don't duplicate — cost if wrong: none.
Task 17: Ruling: marketplace owner also set to Justine Acosta (license decision) and anvilos-core marketplace description updated to name the orchestrator — cost if wrong: none.
Task 17: Ruling: ANVILOS-PACKAGE-REFERENCE/NPM-SCRIPTS test scripts switched to scripts/run-tests.mjs (same Node-26/Windows reason as Task 0) and gained evals/delivery entries — cost if wrong: none.
Task 17: complete (commits 3b98c5a..a166af3, tests: bash -c 'npm run validate && npm test && npm run evals' → ℹ duration_ms 5583.1498)
Task 18: Fix found by the smoke install: root CLI install/validate --native reported 'Claude CLI not found' on Windows (claude is an npm .cmd shim; spawnSync shell:false → ENOENT) — a v0.1.0 bug; extracted lib/spawn.mjs (PATHEXT resolution + explicit cmd.exe with metachar refusal) used by root CLI and evidence; anvilos-tests/engine/spawn.test.mjs RED→GREEN, suite 224/224.
Task 18: Ruling: removed ~/.claude/plugins/cache/anvilos (created by the 04:03 smoke install) as part of the approved cleanup; left ~/.claude/plugins/data/anvilos-core-inline (empty, dated 2026-12-03 12:40, predates this work) — cost if wrong: an empty folder remains.
Task 18: complete (commits a166af3..5714fd1, tests: bash -c 'npm run validate && npm test && npm run evals' → ℹ duration_ms 11967.5124)
Final review: fresh reviewer (opus) — verdict "With fixes": 2 Critical, 8 Important, 11 Minor.
Final: fixed C1 lock not mutually exclusive (lost writes, EPERM) — directory lock + mtime staleness + owner-token release + bounded wait + rename retry — "C1: concurrent mutations…" RED→GREEN (0 failures in 8 stress runs), suite 236/236.
Final: fixed C2 deliveryId/folder mismatch overwrote another delivery — load() refuses — "C2: …" RED→GREEN, suite 236/236.
Final: fixed I3 task edited after start to drop verification — kind/verification/ownedPaths locked once started — "I3: …" RED→GREEN.
Final: fixed I4 --req T-xxx skipped freshness — --req accepts REQ-* only; null fingerprint = stale — "I4: …" RED→GREEN.
Final: fixed I5 redaction gaps — JSON keys, sk_live/glpat/AIza/npm/JWT/Basic, *_PASS/credential — "I5: …" RED→GREEN.
Final: fixed I6 impact read/reported .env — secret files excluded from listing, fingerprint, git grep; refs redacted — "I6: …" RED→GREEN.
Final: fixed I7 busy lock discarded evidence run results — bounded 15 s wait — "I7: …" RED→GREEN.
Final: fixed I8 guard false negatives + no PowerShell coverage — patterns extended, PowerShell matcher — "I8: …" ×2 RED→GREEN (also caught and fixed two regex-escaping regressions during the pass).
Final: fixed I9 empty ownedPaths never overlapped — treated as ** for writers — "I9: …" RED→GREEN.
Final: fixed I10 negative review verdict passed the gate — changes-requested/rejected fail until a later independent review; unknown results refused — "I10: …" RED→GREEN.
Final: Ruling: reviewer's "declined" item on the SessionStart output shape (top-level additionalContext, inherited from v0.1.0) — kept as-is; unverified live; listed as a follow-up — cost if wrong: the active-delivery brief may not reach the model at session start (engine behaviour unaffected).
Final: Ruling: reviewer's "declined" Node <20.15.1 .bat CVE note — documented as a recommendation in the final summary, engines field unchanged (>=20) — cost if wrong: users on old Node 20.x have weaker .cmd argument handling.
Final: minor (deferred): delivery init existence check outside the lock (concurrent inits of one id).
Final: minor (deferred): approve's checkpoint path not persisted in delivery.json; checkpoint taken outside the lock.
Final: minor (deferred): waiver gate names not validated; waivers go stale only on scope version.
Final: minor (deferred): build/review evidence has no freshness (no fingerprint).
Final: minor (deferred): release approval not invalidated by later evidence/code changes.
Final: minor (deferred): validator checkAgentContract regex `\s` inside template literal becomes `s`.
Final: minor (deferred): spawn.mjs cmd.exe path drops empty-string arguments.
Final: minor (deferred): gitStatus doesn't unescape non-ASCII quoted paths (use -z).
Final: minor (deferred): glob/overlap matching is case-sensitive on Windows.
Final: minor (deferred): atomicWrite tmp cleanup only on rename failure path (write failure leaves none; ok) — reviewer item resolved partially.
