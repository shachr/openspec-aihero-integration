## Problem Statement

The explicit build order check refuses a new child only when it is in an earlier step than its dependency. A shared parallel step is still accepted.

## Solution

Refuse both earlier and equal build steps for a dependent new child.

## User Stories

1. As a user, I want every split to keep a dependent child after its dependency, so that parallel work cannot start too early.

## Implementation Decisions

- Extend the existing step comparison in `splitOrderError`.
- For a split with `--reorder` and no `buildOrder`, compute the resulting steps before writing and check them too.
- Checking direct dependencies also refuses transitive dependencies in the same step, because every link in a dependency chain must lead to a later step.

## Testing Decisions

- Update the two tests in `test/22-split-default-order.test.mjs` that expected shared steps to succeed.
- Add cases to `test/23-explicit-build-order.test.mjs`.
- Run isolated `npm test` and strict validation.

## Out of Scope

- Dependencies involving existing siblings outside the split.
