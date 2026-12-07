export const meta = {
  name: "feature-delivery",
  description: "Coordinates discovery, architecture, design, implementation planning, quality gates, and handoff for a feature.",
  phases: [{ title: "Parallel analysis" }]
};

// This workflow coordinates bounded analysis. It does not authorize deployment,
// destructive operations, external writes, or database migrations.
const target = args?.target ?? args?.scope ?? "the current project and requested task";
phase("Parallel analysis");
const results = await parallel([
  agent("product-analyst agent task: Clarify outcome, actors, requirements, acceptance criteria, assumptions, and out-of-scope items. Return evidence and blockers. Do not perform production or destructive operations.", { label: "product-analyst" }),
  agent("system-architect agent task: Review affected boundaries, data flows, dependencies, risks, and architecture choices. Return evidence and blockers. Do not perform production or destructive operations.", { label: "system-architect" }),
  agent("qa-architect agent task: Define risk-based validation and acceptance evidence. Return evidence and blockers. Do not perform production or destructive operations.", { label: "qa-architect" })
]);

return {
  workflow: meta.name,
  title: "Feature Delivery",
  target,
  status: "analysis-complete",
  results,
  next: "Synthesize findings, reconcile conflicts, verify evidence, and request any required approval before implementation or external side effects."
};
