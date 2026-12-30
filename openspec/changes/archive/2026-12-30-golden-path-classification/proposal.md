# Proposal: golden-path-classification

## Why

Isolated bug fixes and documentation-only edits should be classified at the end of the proposal stage and switched to a lighter golden-path preset/schema when exactly one matches, without copying schemas into target repos.

## What Changes

- Add `schemas/bugfix/`, `schemas/docs-only/`, `presets/bugfix.yaml`, and `presets/docs-only.yaml` to the preset collection.
- Update `src/setup.mjs` to link `use: [aihero, bugfix, docs-only]` by default.
- Add `src/classify-schema.mjs` and wire `openspec-aihero classify-schema` into the global CLI.
- Add behavioral test `test/06-golden-path-classification.test.mjs`.

## Capabilities

### New Capabilities

- `golden-path-classification`: Proposal-stage classification via `openspec-aihero classify-schema` switching `.openspec.yaml` when exactly one golden-path preset/schema matches.

### Modified Capabilities

## Impact

- New golden-path schemas and presets, `src/classify-schema.mjs`, updated `schemas/aihero/schema.yaml`, `test/06-golden-path-classification.test.mjs`.
