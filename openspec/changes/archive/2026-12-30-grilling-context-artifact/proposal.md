# Proposal: grilling-context-artifact

## Why

Persisting `grilling-context.md` inside `openspec/changes/<id>/` makes the AI Hero interview durable and reproducible as the sole input to `/to-spec`.

## What Changes

- Add `schemas/aihero/templates/grilling-context.md` and `schemas/aihero/templates/aihero-spec.md`.
- Add `src/validate-grilling.mjs` and wire `openspec-aihero validate-grilling` into the global CLI.
- Add behavioral CLI test `test/03-grilling-context-artifact.test.mjs`.

- Make validate-grilling reject only missing, empty, or whitespace-only grilling-context.md, removing the arbitrary minimum length. Add an instruction to the grilling template requiring the agent to record decisions explicitly confirmed with the user, with no unconfirmed assumptions.

## Capabilities

### New Capabilities

- `grilling-context-artifact`: Persists `grilling-context.md` in the change folder and validates via `openspec-aihero validate-grilling` that it is the sole input to `design.md`.

### Modified Capabilities

## Impact

- New templates under `schemas/aihero/templates/`, `src/validate-grilling.mjs`, `test/03-grilling-context-artifact.test.mjs`.
