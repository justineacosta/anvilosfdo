---
name: architecture-planning
description: >-
  Designs the structure of a system or major feature: components and boundaries, data and integration flows, quality
  attributes and trade-offs, recorded as architecture notes and ADRs for the architecture gate. Use for new products, large
  deliveries, cross-cutting changes, or decisions that are expensive to reverse.
---

# Architecture Planning

## Purpose
Choose a structure that meets the requirements and quality attributes with the least complexity, and record the decisions and trade-offs so others can review them now and understand them later.

## When to use
- Large or greenfield deliveries (the engine adds the architecture gate).
- A change spans several modules or services, introduces a new data store, queue or external dependency, or changes a public interface.
- A decision would be expensive to reverse.
- Not for detailed API shapes: use `anvilos-engineering:api-contract-design`; not for table design: use `anvilos-engineering:database-engineering`.

## Method
1. **Start from requirements and quality attributes:** list the drivers that shape the design (scale, latency, availability, security, privacy, cost, team skills, deadlines).
2. **Read the existing system** (`project discover`, key modules) and prefer its patterns unless a driver requires change.
3. **Sketch components and boundaries:** responsibilities, owned data, and the interfaces between them. Keep a component count you can explain.
4. **Trace key flows** end to end through the sketch (the main journey, a failure, a peak-load case).
5. **Consider two or three options** for each significant decision, with their trade-offs against the drivers.
6. **Decide and record ADRs:** context, decision, alternatives, consequences.
7. **Identify risks** (new technology, single points of failure, data migration) and record them with mitigations.
8. **Plan the path:** what must be built first, what can be deferred, how to roll out safely.

## Decision rules
- **Simplest structure that meets the drivers wins;** add services, queues or caches only when a requirement needs them.
- **Each piece of data has one owner** (one component writes it); others read through an interface.
- **Prefer boring, well-understood technology** unless a driver justifies the risk.
- **Design for failure at every boundary:** timeouts, retries with idempotency, and a defined behaviour when a dependency is down.
- **Reversible decisions are made quickly; irreversible ones get an ADR and user review.**
- **Security and privacy are architecture inputs,** not afterthoughts: trust boundaries appear on the diagram.

## Checklist
- [ ] Drivers and quality attributes listed with measures.
- [ ] Components, responsibilities, data ownership and interfaces described.
- [ ] Key flows traced, including failure and peak cases.
- [ ] Options and trade-offs considered for significant decisions.
- [ ] ADRs recorded for irreversible or contested decisions.
- [ ] Risks recorded with mitigations.
- [ ] Rollout order defined.

## Anti-patterns
- **Microservices by default** for a small team or a young product.
- **Shared databases written by several services.**
- **Diagrams with no data ownership or failure behaviour.**
- **Choosing technology first** and fitting requirements to it.
- **Undocumented decisions** that only live in someone's head.

## Verification and evidence
- Write the architecture note and ADRs to the delivery's reports and register them via `anvilos-core:delivery-orchestrator`: `artifact add` (types `architecture` and `adr`).
- Record risks via `anvilos-core:delivery-orchestrator`: `risk add` with probability, impact and mitigation.
- For large deliveries, answer the architecture contract questions and request `approve architecture --statement "<user's words>"`; a plan review by agent `anvilos-core:plan-reviewer` can be recorded as review evidence.

## Example
Driver: exports of up to 10,000 orders must not time out. Option A: generate synchronously in the request (simple, but risks timeouts). Option B: stream rows from the database cursor in the response (simple, no new infrastructure). Option C: background job writing to storage plus a download link (robust, but adds a queue and storage). Decision (ADR-003): B now, because it meets the 10,000 target without new infrastructure; revisit C if exports exceed 100,000 rows. Risk recorded: long-held database cursors; mitigation: read replica and a 60-second limit.

## Handoffs
- Interfaces → `anvilos-engineering:api-contract-design` (agent `anvilos-engineering:api-architect`).
- Data design → `anvilos-engineering:database-engineering` (agent `anvilos-engineering:database-architect`).
- Threats at trust boundaries → `anvilos-quality:threat-modeling`.
- Independent design review → agent `anvilos-engineering:system-architect`.
