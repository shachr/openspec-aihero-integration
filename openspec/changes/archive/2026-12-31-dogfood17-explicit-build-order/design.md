## Problem Statement

`splitOrderError` receives an empty reorder list when the update plan has a `buildOrder`, and `createChangeSet` only checks cycles. An explicit `buildOrder` can therefore put a new child before its dependency.

## Solution

When a split gives an explicit `buildOrder`, normalize it as it would be stored and compare the step indexes of the new children.

## User Stories

1. As a user, I want a split to refuse a build order that contradicts its dependencies, and to tell me how to fix it.

## Implementation Decisions

- Check cycles first, then dependencies.
- Compare build steps, not positions inside a parallel step.
- Reuse `normalizeBuildOrder` so omitted members are checked where they would be stored.
- `create --replace-change` treats an empty `buildOrder` as omitted, as before, and orders automatically.

## Testing Decisions

- Add `test/23-explicit-build-order.test.mjs`.
- Run isolated `npm test` and strict validation.

## Out of Scope

- Deciding whether a dependent child and its dependency may share an explicit parallel step.
- Creation and updates that do not split a change.
