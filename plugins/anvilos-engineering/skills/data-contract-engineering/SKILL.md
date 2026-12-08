---
name: data-contract-engineering
description: >-
  Maintains typed, validated contracts for data crossing boundaries (API payloads, events, files, shared types between
  services and clients): schemas, validation at the edge, versioning and compatibility checks. Use when payloads, events or
  shared types change, or when consumers break because a shape changed.
---

# Data Contract Engineering

## Purpose
Make the shape of data at every boundary explicit, validated and versioned, so producers and consumers can change independently without surprises.

## When to use
- Defining or changing request/response payloads, events, messages, exports or shared types.
- A consumer broke because a field changed, disappeared or arrived in a new format.
- Generating types for clients from a schema.
- Not for API operation design (paths, methods, status codes): use `anvilos-engineering:api-contract-design`.

## Method
1. **Find every boundary** where data crosses process, service or team lines (HTTP, queues, webhooks, files, shared packages).
2. **Write one schema per contract** in a machine-readable format the project uses (for example JSON Schema, OpenAPI components, protobuf, or a schema library), with types, required fields, formats and enums.
3. **Generate or share types** from the schema instead of hand-writing them on each side.
4. **Validate at the edges:** producers validate before sending; consumers validate on receipt and reject or quarantine invalid data with a clear error.
5. **Classify each change:** backward compatible (consumers keep working), forward compatible (old consumers tolerate new data), or breaking.
6. **Version breaking changes:** a new version or a new event type, run both during migration, and remove the old one after consumers move.
7. **Add contract tests** that fail when the schema and the implementation drift.

## Decision rules
- **Adding an optional field is compatible;** removing, renaming, retyping, or making a field required is breaking.
- **Consumers ignore unknown fields** (tolerant reader); producers never remove fields without a version change.
- **Enums are risky:** adding a value can break strict consumers; document how unknown values are handled.
- **Timestamps in ISO 8601 UTC, money as exact decimals or minor units,** IDs as strings.
- **The schema is the source of truth;** generated types beat hand-copied ones.

## Checklist
- [ ] Every boundary has a written schema.
- [ ] Types are generated or shared, not duplicated by hand.
- [ ] Producers and consumers validate at the edge.
- [ ] Each change classified for compatibility.
- [ ] Breaking changes versioned with a migration plan.
- [ ] Contract tests guard against drift.
- [ ] Unknown-field and unknown-enum behaviour documented.

## Anti-patterns
- **Implicit contracts** ("whatever the code returns").
- **Hand-maintained duplicate types** on client and server.
- **Changing a field's meaning** without changing its name or version.
- **Strict consumers that crash on new fields.**
- **Floats for money; local time without zone.**

## Verification and evidence
- Run contract and schema validation tests via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- Register schemas via `anvilos-core:delivery-orchestrator`: `artifact add` (type `api-spec`).
- List consumers of changed contracts in the Q03 impact facts (`impact <paths> --write`).

## Example
The `order.created` event gains `currency`. Classification: an additive optional field, compatible. The schema adds `currency` (ISO 4217 code) as optional; types are regenerated for the two consumer services; consumers default to the account currency when it's absent. Later, making `currency` required is a breaking change, so it ships as `order.created.v2`, published alongside v1 until both consumers confirm the move.

## Handoffs
- Operation design → `anvilos-engineering:api-contract-design`.
- Consumer impact → `anvilos-quality:regression-analysis`.
- Storage design → `anvilos-engineering:database-engineering`.
- Cross-service integration → `anvilos-integrations:integration-engineering`.
