## Problem Statement

`updateChangeSet` checks responsibilities and plan children before checking that the split target is a member. `changeset update --split` without a build order replaces the target with all new children in one step, even when one new child depends on another.

## Solution

Check target membership before the responsibility and plan checks. For a split without a build order, compute dependency levels for the new children and insert those levels where the target's step was.

## User Stories

1. As a user repeating a split, I want to be told that the target is no longer a member.
2. As a user splitting a change into dependent children, I want the default build order to put each dependency first.

## Implementation Decisions

- Membership: compute the members after `--add` and `--remove`, matching the existing preflight check, and check before `missingResponsibilities` and `planChildrenError`.
- Ordering: place each new child at the earliest level after every new child it depends on. Preserve the `--split` order within a level.
- Only dependencies among the new children affect this ordering.
- Cycles: refuse before writing and name the cycle.
- Parallel step: other members of the target's step stay in the first new step. The same helper handles a split with and without `--reorder`.
- Reorder: refuse when `--reorder` puts a new child before a new child it depends on, unless the plan gives an explicit `buildOrder`, which is used as given.
- Initial split: `changeset create --replace-change` uses the same ordering when no `buildOrder` is given and one child depends on another. Otherwise it keeps its previous default.
- Output: successful splits include the resulting `buildOrder`.

## Testing Decisions

- Add `test/22-split-default-order.test.mjs` for the delta scenarios.
- Run isolated `npm test` and `openspec validate --all --strict`.
- Smoke test in a scratch repo.

## Out of Scope

- Changing the default order of `changeset create` without `--replace-change`.
