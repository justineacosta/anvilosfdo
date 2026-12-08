---
name: api-contract-design
description: >-
  Designs API contracts before implementation: resources and operations, request and response shapes, error model,
  authentication, versioning, pagination and idempotency, with contract tests. Use when adding or changing an HTTP, RPC or
  event interface that other code, clients or services depend on.
---

# API Contract Design

## Purpose
Agree the shape and behaviour of an interface before building it, so clients and servers can work in parallel and changes don't break consumers.

## When to use
- A new endpoint, RPC method, webhook or event is introduced.
- An existing interface changes (fields, status codes, semantics).
- Several teams or clients depend on the interface.
- Not for internal function signatures within one module; not for database schema: use `anvilos-engineering:database-engineering`.

## Method
1. **List the operations** from the requirements: who calls what, and why.
2. **Model resources and names** consistently with the existing API (nouns for resources, standard methods; match existing casing and URL style).
3. **Specify each operation:** method and path (or RPC name), auth requirement, request fields with types and validation, response fields, and status codes.
4. **Define the error model:** a consistent error body (code, message, details per field), mapping validation, auth, not-found, conflict and rate-limit cases to status codes.
5. **Handle collections:** pagination (cursor preferred for large or changing sets), filtering and sorting parameters, and limits.
6. **Make writes safe:** idempotency keys for create operations that clients may retry; optimistic concurrency (ETag or version) for updates that can collide.
7. **Plan compatibility:** which changes are additive; how breaking changes are versioned and deprecated.
8. **Write the contract down** (OpenAPI, protobuf, JSON Schema or the project's format) and add contract tests.

## Decision rules
- **Additive changes are safe** (new optional fields, new endpoints); removing or renaming fields, changing types or meanings is breaking.
- **Breaking changes need a new version or a deprecation period** with consumers confirmed.
- **Return 404 rather than 403** for resources the caller must not know exist.
- **Validate at the boundary** and return field-level errors; never echo internal exceptions.
- **Cursor pagination** for large or frequently changing collections; offset only for small, stable ones.
- **Use the existing API's conventions** over personal preference.

## Checklist
- [ ] Every operation has auth, request, response and status codes specified.
- [ ] One consistent error model with field-level validation errors.
- [ ] Collections paginated with limits.
- [ ] Retried creates are idempotent; colliding updates are detected.
- [ ] Compatibility impact stated; breaking changes versioned.
- [ ] Contract written in a machine-readable format.
- [ ] Contract tests cover success and each error case.

## Anti-patterns
- **Leaking database structure** directly as the API shape.
- **200 OK with an error body.**
- **Unbounded list endpoints.**
- **Silent breaking changes** to fields clients rely on.
- **Different error formats** per endpoint.

## Verification and evidence
- Register the contract via `anvilos-core:delivery-orchestrator`: `artifact add` (type `api-spec`).
- Run contract and API tests via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- For interface changes, list consumers in the delivery's Q03 impact facts (`impact <paths> --write`).

## Example
`POST /orders` creates an order. Auth: signed-in customer. Request: `items[]` (sku, quantity ≥ 1), optional `couponCode`. Header `Idempotency-Key` required; a retried request with the same key returns the original 201 response. Errors: 422 with `{ code: "validation_failed", details: [{ field: "items[0].quantity", message: "must be at least 1" }] }`; 409 when stock is insufficient. `GET /orders?cursor=…&limit=50` returns `{ data, nextCursor }`, with the limit capped at 100.

## Handoffs
- Implementation → `anvilos-engineering:backend-engineering` (agent `anvilos-engineering:backend-engineer`).
- Shared schemas across services → `anvilos-engineering:data-contract-engineering`.
- Consumer impact → `anvilos-quality:regression-analysis`.
- Independent review → agent `anvilos-engineering:api-architect`.
