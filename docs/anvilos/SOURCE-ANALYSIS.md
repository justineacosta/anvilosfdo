# Reference Source Analysis

This document records design patterns observed in the user-supplied ZIP archives and selected files in the corresponding public repositories. It is not a claim that Anvilos has reproduced every feature or achieved any upstream benchmark.

## Supplied snapshots

| Reference | Source URL | Supplied archive | Archive entries | Relevant files observed |
|---|---|---|---:|---|
| Superpowers | https://github.com/obra/superpowers | `superpowers-main(1).zip` | 309 | 15 `SKILL.md` files, 6 script files, 5 hook files, 102 test files |
| Ponytail | https://github.com/DietrichGebert/ponytail | `ponytail-main.zip` | 276 | 6 `SKILL.md` files, 7 command files, 7 script files, 22 hook files, 24 test files |
| Claude SEO | https://github.com/AgricIDaniel/claude-seo | `claude-seo-main.zip` | 700 | 29 `SKILL.md` files, 20 agent markdown files, 70 scripts, 4 hook files, 162 test files |

Counts describe file patterns within the supplied ZIP snapshots, not runtime capabilities or current repository totals. ZIP names do not identify a pinned commit, so this is not a commit-reproducible comparison.

## Superpowers: development method

Source-derived patterns observed:
- A composable skill-based software development methodology rather than a monolithic prompt.
- Clarification/brainstorming and design approval before planning.
- Explicit implementation plans sized for step-by-step execution.
- Subagent-driven development and parallel dispatch.
- Test-driven development with a visible Red-Green-Refactor cycle.
- Systematic debugging, code review, branch finishing, and skill authoring.
- Plugin installation paths and adapters for multiple agent harnesses.

Anvilos adaptation:
- Provides its own brainstorming, writing/executing plan, TDD, debugging, delegation, worktree, branch finishing, and authoring skills.
- Adds durable workflow checkpoints and explicit approval state.
- Initially targets Claude Code and keeps portability as a future adapter objective, rather than claiming current multi-harness support.

## Ponytail: minimal implementation and quality discipline

Source-derived patterns observed:
- Emphasis on choosing simple, native, existing mechanisms before adding code/dependencies.
- A review/audit/debt workflow around code quality and improvement.
- Configurable depth/modes and automation hooks.
- An explicit debt/shortcut treatment and concrete correctness/security/test checks.

Anvilos adaptation:
- `minimal-complete-change` encodes native-first and reuse-first decisions.
- Shortcut markers require a specific, observable upgrade trigger and are not allowed to bypass safety controls.
- Debt scanning is a deterministic local script.
- Anvilos uses a configurable quality gate and keeps hooks context-only in the initial release.

## Claude SEO: domain-specific modular toolkit

Source-derived patterns observed:
- SEO is separated into a central router and specialist skills.
- Specialist agents cover technical SEO, content, schema, sitemap, performance, visual, GEO, local, maps, analytics, backlinks, e-commerce, and related domains.
- Executable Python/Node scripts handle crawling, validation, API access, reports, and utility tasks.
- Optional extensions mirror external provider/MCP capabilities.
- Structured output envelopes, documentation, schema files, and extensive tests are part of the plugin design.
- URL safety and untrusted page content are explicit concerns in the source materials.

Anvilos adaptation:
- SEO is an optional standalone plugin with a router and focused specialist skills/agents.
- Initial bundled utilities validate local sitemap, JSON-LD, and GSC CSV files; URL safety is preflight-only.
- No general-purpose network crawler or provider integrations are bundled in this initial package.
- Optional integrations are documented and capability-detected rather than auto-installed.

## Licensing and attribution

The supplied archives identify MIT licenses. Anvilos's source files are independently authored and do not copy their source implementation. The repositories are acknowledged as architectural references. Before copying any upstream code or adapting assets in a later version, re-check the exact source file's license, notices, and provenance and preserve required attribution.

## Inspection limits

Selected live repository files were checked to confirm repository identity and review representative current design patterns. The supplied archives were used for broad structure counts. No exhaustive commit-pinned diff, complete license audit of every file, or parity test against all upstream features is claimed.
