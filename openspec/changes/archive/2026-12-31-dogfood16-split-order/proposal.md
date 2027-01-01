## Why

Dogfood run 16 found two problems. Splitting a change that was already split can report "Plan names unknown child…" or "Missing responsibility…" instead of saying the target is not a member. Also, a split plan without `buildOrder` puts dependent new children in the same parallel build step.

## What Changes

- Check that the split target is a member before checking responsibilities and plan children.
- Refuse dependency cycles among new children and conflicting reorders, and report the resulting build order after a successful split.
- When a split plan gives no `buildOrder` and one new child depends on another, order the new children by their dependencies. Approved by the user on 2026-12-31.

## Capabilities

### New Capabilities

### Modified Capabilities
- `dynamic-changeset-updates`: split validation order and default build order for dependent new children.

## Impact

- `src/changeset.mjs`
- `test/22-split-default-order.test.mjs`
