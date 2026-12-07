export const meta = {
  name: "workflow-health",
  description: "Checks an existing Anvilos workflow state and evidence for drift or incomplete gates.",
  phases: [{ title: "Parallel analysis" }]
};

// This workflow coordinates bounded analysis. It does not authorize deployment,
// destructive operations, external writes, or database migrations.
const target = args?.target ?? args?.scope ?? "the current project and requested task";
phase("Parallel analysis");
const results = await parallel([
  agent("workflow-state-auditor agent task: Compare the current workflow state against repository artifacts and verification evidence. Return evidence and blockers. Do not perform production or destructive operations.", { label: "workflow-state-auditor" }),
  agent("plan-reviewer agent task: Identify missing approvals, incomplete acceptance criteria, and invalidated assumptions. Return evidence and blockers. Do not perform production or destructive operations.", { label: "plan-reviewer" })
]);

return {
  workflow: meta.name,
  title: "Workflow Health Check",
  target,
  status: "analysis-complete",
  results,
  next: "Synthesize findings, reconcile conflicts, verify evidence, and request any required approval before implementation or external side effects."
};
