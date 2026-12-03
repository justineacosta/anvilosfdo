export const meta = {
  name: "quality-gate",
  description: "Runs a risk-based review of implementation evidence and reports pass, conditional pass, or blocked.",
  phases: [{ title: "Parallel analysis" }]
};

// This workflow coordinates bounded analysis. It does not authorize deployment,
// destructive operations, external writes, or database migrations.
const target = args?.target ?? args?.scope ?? "the current project and requested task";
phase("Parallel analysis");
const results = await parallel([
  agent("code-reviewer agent task: Review the current diff and relevant surrounding code. Return evidence and blockers. Do not perform production or destructive operations.", { label: "code-reviewer" }),
  agent("test-engineer agent task: Inspect test commands and available results; run only safe relevant tests. Return evidence and blockers. Do not perform production or destructive operations.", { label: "test-engineer" }),
  agent("accessibility-reviewer agent task: Review UI changes for accessibility gaps where applicable. Return evidence and blockers. Do not perform production or destructive operations.", { label: "accessibility-reviewer" }),
  agent("security-reviewer agent task: Review security-sensitive changes and authorization boundaries. Return evidence and blockers. Do not perform production or destructive operations.", { label: "security-reviewer" })
]);

return {
  workflow: meta.name,
  title: "Quality Gate",
  target,
  status: "analysis-complete",
  results,
  next: "Synthesize findings, reconcile conflicts, verify evidence, and request any required approval before implementation or external side effects."
};
