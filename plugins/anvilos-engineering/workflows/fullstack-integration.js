export const meta = {
  name: "fullstack-integration",
  description: "Maps and verifies frontend-to-backend wiring for an approved module.",
  phases: [{ title: "Parallel analysis" }]
};

// This workflow coordinates bounded analysis. It does not authorize deployment,
// destructive operations, external writes, or database migrations.
const target = args?.target ?? args?.scope ?? "the current project and requested task";
phase("Parallel analysis");
const results = await parallel([
  agent("codebase-scout agent task: Inventory screens, forms, buttons, routes, APIs, database entities, roles, and existing behavior. Return evidence and blockers. Do not perform production or destructive operations.", { label: "codebase-scout" }),
  agent("api-architect agent task: Review data contracts, request/response schemas, validation, and error semantics. Return evidence and blockers. Do not perform production or destructive operations.", { label: "api-architect" }),
  agent("fullstack-wiring-engineer agent task: Produce an end-to-end wiring gap map and implementation sequence; do not bypass approval boundaries. Return evidence and blockers. Do not perform production or destructive operations.", { label: "fullstack-wiring-engineer" })
]);

return {
  workflow: meta.name,
  title: "Full-Stack Integration",
  target,
  status: "analysis-complete",
  results,
  next: "Synthesize findings, reconcile conflicts, verify evidence, and request any required approval before implementation or external side effects."
};
