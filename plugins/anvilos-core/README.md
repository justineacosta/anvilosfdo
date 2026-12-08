# Anvilos Core

Core orchestration, disciplined development methodology, resumable workflow state, skill authoring, and plugin governance.

## Install

Install this plugin from the local Anvilos marketplace with the Anvilos installer. See the repository root `README.md` and `docs/anvilos/INSTALLATION.md`.

## Contents

- `skills/`: specialist instructions and references.
- `agents/`: bounded subagents with explicit tool permissions.
- `commands/`: user-invocable slash commands.
- `workflows/`: native dynamic workflow modules where supported.
- `scripts/`: deterministic utilities, when present.

**Entry points:**
- Slash commands such as `/anvilos-core:delivery <goal>`.
- Plain words such as "use anvilos" or "use anvilos to <task>", which load the `anvilos` router skill.

This plugin does not auto-install external services or grant permissions.
