# Anvilos Engineering

Product discovery, requirements, architecture, design systems, database and API engineering, frontend, backend, and full-stack integration.

**Claude Design handoff (0.3.0):** `/anvilos-engineering:design-handoff <canvas link>` uses the `claude-design-handoff` skill to turn a Claude Design canvas into a governed delivery: snapshot, tokens, a reviewed component map, data needs, one task per screen, the design gate and a fidelity review by `ux-design-reviewer`. `check` detects canvas changes. Needs anvilos-core, and the artifacts tools to read the canvas; without them, see the manual route in the skill.

## Install

Install this plugin from the local Anvilos marketplace with the Anvilos installer. See the repository root `README.md` and `docs/anvilos/INSTALLATION.md`.

## Contents

- `skills/`: specialist instructions and references.
- `agents/`: bounded subagents with explicit tool permissions.
- `commands/`: user-invocable slash commands.
- `workflows/`: native dynamic workflow modules where supported.
- `scripts/`: deterministic utilities, when present.

This plugin does not auto-install external services or grant permissions.
