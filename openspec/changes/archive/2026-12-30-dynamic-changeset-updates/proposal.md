# Proposal: dynamic-changeset-updates

## Why

As teams write proposals and learn more about individual slices in a change set, the set's structure often evolves—new slices emerge, redundant ones get dropped, ordering shifts, or a slice needs further splitting. Keeping the change-set index and every affected change's `x-change-set` metadata synchronized prevents drift.

## What Changes

- Extend `scripts/changeset.mjs` with `update` (`--add`, `--remove`, `--reorder`, `--split`), rejecting edits on already-archived change sets and keeping `changeset.json`, `README.md`, and all affected `.openspec.yaml` `x-change-set` fields in sync.
- Update `schemas/aihero/schema.yaml` `proposal` `instruction` with a short end-of-proposal check for any change belonging to a change set.

## Capabilities

### New Capabilities

- `dynamic-changeset-updates`: Keeps active change sets editable (add, remove, reorder, split) until archived, synchronizing both the change-set index and affected `x-change-set` fields.

### Modified Capabilities

## Impact

- Updated `scripts/changeset.mjs` and `schemas/aihero/schema.yaml`.
