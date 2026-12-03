export const meta = {
  name: "privacy-security-gate",
  description: "Reviews privacy and security risk before a sensitive feature or release.",
  phases: [{ title: "Parallel analysis" }]
};

// This workflow coordinates bounded analysis. It does not authorize deployment,
// destructive operations, external writes, or database migrations.
const target = args?.target ?? args?.scope ?? "the current project and requested task";
phase("Parallel analysis");
const results = await parallel([
  agent("threat-modeler agent task: Identify threats and required controls. Return evidence and blockers. Do not perform production or destructive operations.", { label: "threat-modeler" }),
  agent("security-reviewer agent task: Review implementation evidence and security tests. Return evidence and blockers. Do not perform production or destructive operations.", { label: "security-reviewer" }),
  agent("privacy-reviewer agent task: Review data minimization, retention, exposure, and logging. Return evidence and blockers. Do not perform production or destructive operations.", { label: "privacy-reviewer" })
]);

return {
  workflow: meta.name,
  title: "Privacy and Security Gate",
  target,
  status: "analysis-complete",
  results,
  next: "Synthesize findings, reconcile conflicts, verify evidence, and request any required approval before implementation or external side effects."
};
