export const meta = {
  name: "seo-page-review",
  description: "Reviews one requested page with focused technical, content, schema, and UX evidence.",
  phases: [{ title: "Parallel analysis" }]
};

// This workflow coordinates bounded analysis. It does not authorize deployment,
// destructive operations, external writes, or database migrations.
const target = args?.target ?? args?.scope ?? "the current project and requested task";
phase("Parallel analysis");
const results = await parallel([
  agent("seo-technical agent task: Inspect the target page technical signals and render behavior. Return evidence and blockers. Do not perform production or destructive operations.", { label: "seo-technical" }),
  agent("seo-content agent task: Assess intent satisfaction and content quality. Return evidence and blockers. Do not perform production or destructive operations.", { label: "seo-content" }),
  agent("seo-schema agent task: Check structured data if present and relevant. Return evidence and blockers. Do not perform production or destructive operations.", { label: "seo-schema" }),
  agent("seo-performance agent task: Check available performance evidence. Return evidence and blockers. Do not perform production or destructive operations.", { label: "seo-performance" })
]);

return {
  workflow: meta.name,
  title: "SEO Page Review",
  target,
  status: "analysis-complete",
  results,
  next: "Synthesize findings, reconcile conflicts, verify evidence, and request any required approval before implementation or external side effects."
};
