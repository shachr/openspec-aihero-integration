## Why

Dogfood run 17 found that an explicit `--plan` `buildOrder` can put a new child before another new child it depends on. Both `changeset update --split` and `changeset create --replace-change` store that order, and `check-order` then blocks the dependency behind the dependent change.

## What Changes

- Refuse a split whose explicit `buildOrder` puts a new child in an earlier step than another new child it depends on. Approved by the user on 2026-12-31.
- The error names both changes and explains how to fix the plan. The command exits 1 and changes nothing on disk.

## Capabilities

### New Capabilities

### Modified Capabilities
- `dynamic-changeset-updates`: explicit build orders for splits must respect dependencies among the new children.

## Impact

- `src/changeset.mjs`
- `test/23-explicit-build-order.test.mjs`
