export const meta = {
  name: "security-review",
  description: "Coordinates threat modeling and independent read-only security review.",
  phases: [{ title: "Parallel analysis" }]
};

// This workflow coordinates bounded analysis. It does not authorize deployment,
// destructive operations, external writes, or database migrations.
const target = args?.target ?? args?.scope ?? "the current project and requested task";
phase("Parallel analysis");
const results = await parallel([
  agent("threat-modeler agent task: Map assets, actors, trust boundaries, abuse cases, mitigations, and residual risks. Return evidence and blockers. Do not perform production or destructive operations.", { label: "threat-modeler" }),
  agent("security-reviewer agent task: Inspect the scoped implementation and report evidence-backed vulnerabilities. Return evidence and blockers. Do not perform production or destructive operations.", { label: "security-reviewer" }),
  agent("supply-chain-auditor agent task: Review dependencies and build/install attack surface. Return evidence and blockers. Do not perform production or destructive operations.", { label: "supply-chain-auditor" })
]);

return {
  workflow: meta.name,
  title: "Security Review",
  target,
  status: "analysis-complete",
  results,
  next: "Synthesize findings, reconcile conflicts, verify evidence, and request any required approval before implementation or external side effects."
};
