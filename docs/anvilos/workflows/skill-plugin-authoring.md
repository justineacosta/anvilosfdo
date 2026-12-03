# Skill and Plugin Authoring Workflow

Use to add reusable Anvilos capabilities.

## Entry criteria
- Scope and authorized project/environment are known.
- Relevant project instructions and prior decisions have been read.
- Material questions have been confirmed; do not repeat answered questions.

## Phases

### 1. Problem

Identify who needs the capability, trigger conditions, inputs, and expected output.

### 2. Design

Choose whether it belongs as a skill, agent, command, workflow, script, hook, reference, or separate plugin.

### 3. Implement

Keep main instructions focused, use progressive disclosure, minimize tool permissions, and avoid duplicated policy.

### 4. Test

Validate manifest/frontmatter, broken links, workflow JS syntax, scripts, hooks, and platform-native CLI behavior.

### 5. Document

Add usage, dependencies, version/compatibility, safety boundaries, and examples.

### 6. Release

Review license/provenance, update changelog and marketplace, and require user approval before publishing.

## Completion record

Record completed/skipped/blocked phases, approvals, decisions, artifacts, tests and actual outcomes, outstanding risks, and next owner in `.anvilos/state/` or the project's existing delivery documentation. Skipped phases need a reason. Do not mark a phase complete without evidence.
