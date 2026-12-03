export const meta = {
  name: "seo-site-audit",
  description: "Coordinates evidence-based site SEO analysis with conditional specialists.",
  phases: [{ title: "Parallel analysis" }]
};

// This workflow coordinates bounded analysis. It does not authorize deployment,
// destructive operations, external writes, or database migrations.
const target = args?.target ?? args?.scope ?? "the current project and requested task";
phase("Parallel analysis");
const results = await parallel([
  agent("seo-technical agent task: Review crawlability, indexability, canonicalization, sitemap, rendering, and redirects. Return evidence and blockers. Do not perform production or destructive operations.", { label: "seo-technical" }),
  agent("seo-content agent task: Review content usefulness, intent, accuracy, quality, and site structure. Return evidence and blockers. Do not perform production or destructive operations.", { label: "seo-content" }),
  agent("seo-schema agent task: Review structured data and visible-content parity. Return evidence and blockers. Do not perform production or destructive operations.", { label: "seo-schema" }),
  agent("seo-performance agent task: Assess actual performance measurements and label data source and date. Return evidence and blockers. Do not perform production or destructive operations.", { label: "seo-performance" }),
  agent("seo-geo agent task: Assess machine-readable content and citation readiness without promising AI placements. Return evidence and blockers. Do not perform production or destructive operations.", { label: "seo-geo" })
]);

return {
  workflow: meta.name,
  title: "SEO Site Audit",
  target,
  status: "analysis-complete",
  results,
  next: "Synthesize findings, reconcile conflicts, verify evidence, and request any required approval before implementation or external side effects."
};
