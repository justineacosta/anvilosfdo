export const meta = {
  name: "integration-readiness",
  description: "Reviews the proposed provider/tool integration and its safe implementation prerequisites.",
  phases: [{ title: "Parallel analysis" }]
};

// This workflow coordinates bounded analysis. It does not authorize deployment,
// destructive operations, external writes, or database migrations.
const target = args?.target ?? args?.scope ?? "the current project and requested task";
phase("Parallel analysis");
const results = await parallel([
  agent("mcp-architect agent task: Inspect the actual tool/server schemas, scopes, and transport requirements. Return evidence and blockers. Do not perform production or destructive operations.", { label: "mcp-architect" }),
  agent("provider-contract-reviewer agent task: Review provider contract, version, auth, quotas, errors, and idempotency. Return evidence and blockers. Do not perform production or destructive operations.", { label: "provider-contract-reviewer" }),
  agent("security-reviewer agent task: Review secrets, trust boundary, data exposure, and required approvals. Return evidence and blockers. Do not perform production or destructive operations.", { label: "security-reviewer" })
]);

return {
  workflow: meta.name,
  title: "Integration Readiness",
  target,
  status: "analysis-complete",
  results,
  next: "Synthesize findings, reconcile conflicts, verify evidence, and request any required approval before implementation or external side effects."
};
