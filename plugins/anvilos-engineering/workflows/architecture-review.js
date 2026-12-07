export const meta = {
  name: "architecture-review",
  description: "Independently reviews architecture boundaries, data flow, risk, and decision quality.",
  phases: [{ title: "Parallel analysis" }]
};

// This workflow coordinates bounded analysis. It does not authorize deployment,
// destructive operations, external writes, or database migrations.
const target = args?.target ?? args?.scope ?? "the current project and requested task";
phase("Parallel analysis");
const results = await parallel([
  agent("system-architect agent task: Review architecture and identify material trade-offs and failure modes. Return evidence and blockers. Do not perform production or destructive operations.", { label: "system-architect" }),
  agent("database-architect agent task: Review data ownership, consistency, constraints, and migration risk. Return evidence and blockers. Do not perform production or destructive operations.", { label: "database-architect" }),
  agent("api-architect agent task: Review interface stability, compatibility, and auth boundaries. Return evidence and blockers. Do not perform production or destructive operations.", { label: "api-architect" })
]);

return {
  workflow: meta.name,
  title: "Architecture Review",
  target,
  status: "analysis-complete",
  results,
  next: "Synthesize findings, reconcile conflicts, verify evidence, and request any required approval before implementation or external side effects."
};
