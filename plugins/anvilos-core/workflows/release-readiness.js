export const meta = {
  name: "release-readiness",
  description: "Collects quality and operational evidence and makes a recommendation; never deploys.",
  phases: [{ title: "Parallel analysis" }]
};

// This workflow coordinates bounded analysis. It does not authorize deployment,
// destructive operations, external writes, or database migrations.
const target = args?.target ?? args?.scope ?? "the current project and requested task";
phase("Parallel analysis");
const results = await parallel([
  agent("code-reviewer agent task: Review the release diff for correctness, regressions, and maintainability. Return evidence and blockers. Do not perform production or destructive operations.", { label: "code-reviewer" }),
  agent("qa-architect agent task: Review test coverage, failures, and acceptance evidence. Return evidence and blockers. Do not perform production or destructive operations.", { label: "qa-architect" }),
  agent("sre-reviewer agent task: Review observability, rollback, migrations, and operational readiness. Return evidence and blockers. Do not perform production or destructive operations.", { label: "sre-reviewer" }),
  agent("release-manager agent task: Synthesize go/no-go recommendation and outstanding approvals. Return evidence and blockers. Do not perform production or destructive operations.", { label: "release-manager" })
]);

return {
  workflow: meta.name,
  title: "Release Readiness",
  target,
  status: "analysis-complete",
  results,
  next: "Synthesize findings, reconcile conflicts, verify evidence, and request any required approval before implementation or external side effects."
};
