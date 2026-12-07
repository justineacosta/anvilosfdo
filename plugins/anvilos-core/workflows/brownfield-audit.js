export const meta = {
  name: "brownfield-audit",
  description: "Maps an existing application and produces a prioritized evidence-based remediation backlog.",
  phases: [{ title: "Parallel analysis" }]
};

// This workflow coordinates bounded analysis. It does not authorize deployment,
// destructive operations, external writes, or database migrations.
const target = args?.target ?? args?.scope ?? "the current project and requested task";
phase("Parallel analysis");
const results = await parallel([
  agent("codebase-scout agent task: Inventory routes, modules, APIs, data models, auth, jobs, integrations, tests, and operational docs. Return evidence and blockers. Do not perform production or destructive operations.", { label: "codebase-scout" }),
  agent("security-reviewer agent task: Review security-sensitive boundaries, authz, tenant isolation, input handling, and secrets. Return evidence and blockers. Do not perform production or destructive operations.", { label: "security-reviewer" }),
  agent("qa-architect agent task: Assess automated coverage, regression gaps, and release evidence. Return evidence and blockers. Do not perform production or destructive operations.", { label: "qa-architect" })
]);

return {
  workflow: meta.name,
  title: "Brownfield Application Audit",
  target,
  status: "analysis-complete",
  results,
  next: "Synthesize findings, reconcile conflicts, verify evidence, and request any required approval before implementation or external side effects."
};
