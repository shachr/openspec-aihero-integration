## Why

Dogfood run 15 found two defects introduced with slice 19. `openspec-aihero doctor` reports a `vanilla-drift` warning on a normal global install (`npm i -g @fission-ai/openspec` plus `npm i -g github:shachr/openspec-aihero-integration#<ref>`) because it looks for OpenSpec beside the integration package, where a global install has no `node_modules/@fission-ai/openspec`. Several docs and specs still describe the removed review gate.

## What Changes

- `doctor` resolves the installed OpenSpec the way a user's shell does: the `openspec` on PATH (or `--openspec-bin`), then its package root, with the global npm root as a fallback. It warns only on a real hash mismatch, and says OpenSpec was not found when it cannot be located.
- `docs/dogfooding.md`, `README.md`, `docs/capability-map.md`, `docs/todo.md`, and the `retro` and `review-gate` main specs describe the code-review → `openspec-verify-change` → retro flow instead of the removed review gate.

## Capabilities

### New Capabilities

### Modified Capabilities
- `retro`: Retro requirements refer to the `aihero` apply and `verify-and-retro` instructions instead of review-gate instructions.
- `review-gate`: The capability purpose describes the replacement flow instead of the removed review gate.

## Impact

- `src/doctor.mjs`, `test/19-intent-specs-criteria.test.mjs`
- `README.md`, `docs/dogfooding.md`, `docs/capability-map.md`, `docs/todo.md`
