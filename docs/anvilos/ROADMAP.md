# Anvilos Roadmap

## 0.1.0 (initial package)
- Claude Code marketplace with modular local plugins.
- Core delivery methods and specialist capabilities; a hierarchical agent catalog; commands; native dynamic workflows; portable playbooks.
- Context-only lifecycle hooks; local workflow state CLI; inventory, debt and validation utilities; offline SEO helpers.

## 0.2.0: Full Delivery Orchestrator, priorities P0–P2 (implemented)
- **P0, foundation:** core orchestrator; project intelligence; Delivery Intelligence Contract; capability discovery and routing; workflow and path selection; task management; persistent state; context management (brief status, project knowledge); permission governance (PreToolUse guard); approval management.
- **P1, delivery and execution:** requirements engineering and traceability; scope baselines and change requests; architecture and design gates; Plan Canvas board and design-gate integration; change-impact facts; agent collaboration (task and result contracts); parallel-execution safeguards (ownership, worktrees); integration controls (out-of-scope detection).
- **P2, quality and governance:** testing orchestration (`evidence run`); independent review; security review gate; quality gates; evidence registry; risk management; remediation flow; delivery reporting.
- 14 automated orchestration eval scenarios. Live model-behaviour scripts are written but not run.

## Planned (not implemented or claimed)

### P3: production delivery
Environment management; dependency intelligence (vulnerability, license and lockfile analysis); migration governance automation; API and integration governance (OpenAPI, breaking-change detection); CI/CD coordination; release management automation; monitoring; incident management; disaster-recovery verification.

### P4: advanced intelligence
Intelligent model routing beyond the static per-agent model and effort set in 0.6.0 (AGENT-REGISTRY.md); context optimization; agent evaluation history and benchmarks; token and cost metering beyond the transcript-based `budget meter` of 0.6.0 (live per-call limits, the Usage and Cost API); continuous learning; client delivery management dashboards; autonomy Level 5 (continuous operations); multi-project capabilities.

### P5: enterprise extensibility
Advanced compliance; enterprise governance and organization policies; advanced reporting; advanced disaster recovery; multi-project administration; advanced resource optimization.

### Carried over from 0.1.0
Cross-harness adapters; optional MCP/provider adapters with integration tests; a full SEO crawl/render pipeline; analytics connectors; signed release artifacts; an expanded eval corpus. Contract rewrites for the 41 remaining agents.

## Release policy
Each extension requires a threat review, a compatibility check, tests, documentation, and a user-facing explanation of the permissions it needs and the external side effects it can have.
