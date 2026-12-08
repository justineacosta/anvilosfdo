# Anvilos Evaluation Suite

These are starter evaluation cases, not a benchmark score or a substitute for testing in the target Claude Code runtime. They test whether skills activate appropriately, respect boundaries, ask for missing decisions, and report evidence honestly.

Run the structural checks with `npm run validate`. Review the cases manually or adapt them to the Claude Code plugin eval system supported by the installed version.

The Full Delivery Orchestrator evaluation suite (16 scenarios: the 14 from spec §38, the "use anvilos" entry and the Claude Design handoff) lives in [orchestration/](orchestration/README.md): run `npm run evals`.
