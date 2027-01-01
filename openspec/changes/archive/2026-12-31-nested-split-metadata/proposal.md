## Why

The run 15 recheck found that a nested split (`changeset update --split` on a child) erases the responsibility and dependencies of the sibling changes in `changeset.json` and the change-set README. Splitting `todo-lists` cleared `todo-list-sharing`'s responsibility and its dependency on `todo-lists`. The update replaces the stored children with only the plan's children instead of merging them.

## What Changes

- `changeset update` merges the plan's children into the stored children instead of replacing them, so every sibling the plan does not mention keeps its responsibility and dependencies.
- When a split replaces a change, siblings that depended on it depend on all of its new children instead, unless the plan gives that sibling its own dependencies.
- `finalize-split` and `check-split` follow recorded children down to their current descendants when those children were split again.
- A split is refused, before anything changes, when a new child is already a member, when a new child id contains a separator such as `/`, is empty, or repeats, and when the plan names a child that is not created or kept.
- Running the same split twice keeps the existing clean error that the target is not a member.
- `--reorder` keeps the parallel grouping of the build order unless a build order is given.
- `finalize-split` stays a separate step and `check-split` stays read-only. The CLI still requires a responsibility for every split child.

## Capabilities

### New Capabilities

### Modified Capabilities
- `dynamic-changeset-updates`: Updates merge child metadata, remap dependencies, refuse invalid split input, and keep parallel steps on reorder.
- `change-set-support`: The Children table keeps sibling metadata, and split checks follow descendants.

## Impact

- `src/changeset.mjs`, `src/cli.mjs`
- `test/21-nested-split-metadata.test.mjs`
