export const meta = {
  name: "incident-triage",
  description: "Structures incident information and coordinates safe triage; it does not execute risky remediation.",
  phases: [{ title: "Parallel analysis" }]
};

// This workflow coordinates bounded analysis. It does not authorize deployment,
// destructive operations, external writes, or database migrations.
const target = args?.target ?? args?.scope ?? "the current project and requested task";
phase("Parallel analysis");
const results = await parallel([
  agent("incident-commander agent task: Establish severity, impact, timeline, communications, and immediate priorities. Return evidence and blockers. Do not perform production or destructive operations.", { label: "incident-commander" }),
  agent("sre-reviewer agent task: Analyze service health, logs/metrics/traces, recent changes, and recovery options. Return evidence and blockers. Do not perform production or destructive operations.", { label: "sre-reviewer" }),
  agent("security-reviewer agent task: Assess potential security compromise when indicators warrant it. Return evidence and blockers. Do not perform production or destructive operations.", { label: "security-reviewer" })
]);

return {
  workflow: meta.name,
  title: "Incident Triage",
  target,
  status: "analysis-complete",
  results,
  next: "Synthesize findings, reconcile conflicts, verify evidence, and request any required approval before implementation or external side effects."
};
