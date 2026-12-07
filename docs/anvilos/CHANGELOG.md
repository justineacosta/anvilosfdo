# Changelog

## 0.2.0 — Full Delivery Orchestrator (P0–P2)
- **Delivery engine** in `anvilos-core` (`engine/cli.mjs`, zero dependencies):
  - delivery records (schema v2) and the 10-question Delivery Intelligence Contract
  - classification into 13 delivery paths, with gates scaled by size
  - capability registry and routing
  - task graph with ownership, worktree isolation and autonomy limits
  - requirements traceability, scope baselines and change requests
  - approvals with staleness, operation approvals and waivers
  - evidence capture with redaction, quality gates and release readiness
  - risk register, budgets, read-only recovery, change-impact facts
  - contract reports and the Plan Canvas delivery board
- **Hooks:** SessionStart shows the active delivery; the new PreToolUse Bash guard asks before sensitive operations (it never allows or denies).
- **Skills:**
  - rewritten: `delivery-orchestrator`, `anvilos`, `workflow-resume`, `anvilos-status`, `plan-canvas`
  - new: `change-impact-analysis`, `delivery-retrospective`
- **Commands:**
  - rewired: `delivery`, `plan`, `audit`, `status`, `resume`, `review`, `test`, `security`, `release`
  - new: `/anvilos-core:impact`, `/anvilos-core:improve`
- **Agents:** full contracts and least-privilege tools for the 16 orchestrator-routed agents.
- **Schemas:** `delivery.schema.json`; `anvilos-config.schema.json` (was referenced but missing).
- **Tests:** 216 engine, CLI, hook, skill, agent, command and doc tests, plus 14 orchestration eval scenarios.
- **Fixes:**
  - plugin commands no longer call the repo-root CLI, which isn't shipped with installed plugins
  - reference test path corrected
  - duplicate LICENSE removed
  - `.gitattributes` enforces LF so frontmatter validation works on Windows checkouts
- **Versions** bumped to 0.2.0; the author is set to Justine Acosta.
- **Final-review hardening:**
  - atomic directory lock with bounded wait;
  - deliveryId/folder mismatch refused;
  - task verification locked after start;
  - unfingerprinted evidence counts as stale;
  - broader secret redaction; `.env*` files are never read;
  - more guard patterns, plus a PowerShell guard;
  - empty ownership conflicts with every other writer;
  - negative review verdicts fail the gate;
  - Windows `.cmd` shims (claude, npm) spawn portably in the root CLI.

## 0.1.0 — Initial generated release
- Introduced six core/specialist Claude Code plugins plus an optional domain-packs plugin (seven installable plugins total).
- Added 95 skills across core delivery, engineering, quality, operations, SEO, integrations, and optional domain packs.
- Added hierarchical specialist subagents, namespaced commands, dynamic workflow modules, and portable Markdown playbooks.
- Added safe local CLI utilities for inventory, workflow state, debt scanning, validation, and dry-run plugin installation.
- Added context-only lifecycle hooks and local/offline SEO utilities.
- Added architecture, security, source analysis, installation, and contribution documentation.
