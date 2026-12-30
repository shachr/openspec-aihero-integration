# Proposal: dynamic-changeset-updates

## Why

Active change sets evolve as individual proposals are written. `openspec-aihero changeset update` keeps both the change-set index and every affected change's `x-change-set` metadata in sync until the change set is archived.

## What Changes

- Extend `src/changeset.mjs` and `openspec-aihero changeset update` with `--add`, `--remove`, `--reorder`, and `--split` plus archived-set edit protection.
- Add end-of-proposal check to `schemas/aihero/schema.yaml`.
- Add behavioral test `test/09-dynamic-changeset-updates.test.mjs`.

- Clean up the source change after `changeset update --split` when it is an empty stub, and retain and warn about sources that contain further artifacts.

## Capabilities

### New Capabilities

- `dynamic-changeset-updates`: Editable active change sets via `openspec-aihero changeset update` keeping index and `x-change-set` synchronized.

### Modified Capabilities

## Impact

- Updated `src/changeset.mjs`, `src/cli.mjs`, `schemas/aihero/schema.yaml`, new `test/09-dynamic-changeset-updates.test.mjs`.
