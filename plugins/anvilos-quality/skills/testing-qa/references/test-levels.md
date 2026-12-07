# Test Levels and Selection

- Unit: pure logic and isolated domain rules.
- Component: UI behavior and accessibility semantics.
- Integration: persistence, service boundaries, and adapter behavior.
- API/contract: request/response schemas, auth, errors, and compatibility.
- End-to-end: complete critical user journeys.
- Exploratory: human investigation of usability, edge cases, and unexpected states.

Prioritize fast deterministic tests at lower levels, but retain E2E tests for critical cross-layer behavior. Do not chase coverage percentages without testing meaningful behavior.
