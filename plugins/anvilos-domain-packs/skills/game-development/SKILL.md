---
name: game-development
description: >-
  Builds original games and game systems: a core loop worth playing, deterministic simulation separate from rendering,
  input handling, state and save data with versioning, frame-time and memory budgets, asset pipelines and playtesting.
  Use for game development tasks on the user's own designs; never for recreating a specific existing game.
---

# Game Development

## Purpose
Build a game that is fun to play, runs smoothly on its target devices, and is structured so systems can be tested and changed without breaking everything else.

## When to use
- Designing or implementing a game loop, mechanics, levels, input, physics, AI, saving or UI for a game.
- A game stutters, desyncs or has save bugs.
- Setting up a game project's structure, build or asset pipeline.
- Not for recreating an existing game's name, characters, art, music, levels or look; original designs and genre mechanics are fine.

## Method
1. **Define the core loop:** what the player does every few seconds, the goal over minutes, and the progression over sessions. Prototype it with placeholder art first.
2. **Pick the engine or framework** that fits the platform and the team (for example a web canvas library, Godot, Unity), and its versions.
3. **Separate simulation from rendering:** a fixed-timestep update for game logic and a variable render step, so behaviour doesn't depend on frame rate.
4. **Keep state explicit:** a game state model that can be serialised, which makes saves, replays and tests possible.
5. **Handle input** through an abstraction layer (actions, not keys), with remapping and controller support where the platform expects it.
6. **Version save data:** a version number in every save and migrations for old saves; never crash on a save from an older build.
7. **Set budgets and measure:** target frame time (16.7 ms for 60 fps), memory and load time on the lowest target device; profile before optimising.
8. **Build an asset pipeline:** source assets, compression and atlases, and clear licences for every third-party asset.
9. **Playtest early and often:** watch players without explaining, note confusion and drop-off, and adjust.

## Decision rules
- **Fun first:** prove the core loop with placeholders before investing in content.
- **Logic is testable:** rules, scoring and state transitions have unit tests.
- **Determinism matters** for replays, multiplayer and debugging; seed randomness.
- **Every asset has a licence you can name.**
- **Original work only:** no copied names, characters, art, music or levels from existing games.

## Checklist
- [ ] Core loop described and prototyped.
- [ ] Fixed-timestep simulation separate from rendering.
- [ ] Serialisable state; versioned saves with migrations.
- [ ] Input abstraction with remapping.
- [ ] Frame, memory and load budgets measured on the lowest target.
- [ ] Asset licences recorded.
- [ ] Playtest notes acted on.

## Anti-patterns
- **Movement tied to frame rate** (`x += speed` per frame).
- **Months of content** on an unproven loop.
- **Saves that break** on every update.
- **Global mutable state everywhere,** making systems impossible to test.
- **Assets "found online"** without licences.

## Verification and evidence
- Run rule and state tests via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`.
- Record frame-time measurements on the target device as `--kind command` evidence with the device and build.
- Playtest findings are recorded as written evidence with dates and the number of players.

## Example
An original puzzle-platformer for the web: the core loop is "swap gravity to reach the exit within a move limit". Logic runs at a fixed 60 Hz step, separate from rendering; level state serialises to JSON for saves and an undo stack. Save files carry `version: 3`, with migrations from versions 1 and 2. On a mid-range phone, frame time is 9 ms. Playtests with five players show three missed the gravity mechanic, so the first level is redesigned to teach it.

## Handoffs
- Performance profiling → `anvilos-quality:performance-engineering`.
- Test-first logic → `anvilos-core:test-driven-development`.
- Mobile builds → `anvilos-domain-packs:mobile-engineering`.
- Game systems implementation agent → `anvilos-domain-packs:game-systems-engineer`.
