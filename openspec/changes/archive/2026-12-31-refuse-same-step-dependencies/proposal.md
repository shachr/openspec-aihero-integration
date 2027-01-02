## Why

An explicit `buildOrder` can put a new child in the same parallel build step as another new child it depends on. Members of the same step can proceed independently, so the dependent child could be built before its dependency.

## What Changes

- `changeset update --split` and `changeset create --replace-change` refuse an explicit `buildOrder` that puts a new child in the same step as a new child it depends on. The same check applies to the build order produced by a split combined with `--reorder`. Approved by the user on 2026-12-31.

## Capabilities

### New Capabilities

### Modified Capabilities
- `dynamic-changeset-updates`: split build orders must put each new child after the new children it depends on.

## Impact

- `src/changeset.mjs`
- `test/22-split-default-order.test.mjs`, `test/23-explicit-build-order.test.mjs`
