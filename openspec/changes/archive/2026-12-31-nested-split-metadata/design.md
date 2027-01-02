## Problem Statement

`changeset update --plan` replaces `data.children` with only the plan's children, so a nested split erases siblings' responsibilities and dependencies. Dependencies on the split change are dropped instead of remapped.

## Solution

Merge plan children into stored children by id, remap dependencies on a split change to all of its new children unless the plan overrides them, follow descendants in split checks, refuse invalid split input before writing, and keep parallel build steps on reorder.

## User Stories

1. As a reader of a change-set README, I want every sibling to keep its responsibility and dependencies after a nested split, so that the change set still explains itself.
2. As an agent running a split, I want invalid split input refused before anything changes, so that a mistake does not leave half-written metadata.

## Implementation Decisions

Confirmed by the user on 2026-12-31:
- Merge: start from stored children, overlay plan entries field by field, then normalize to current members.
- Remap: replace a dependency on the split target with all of the target's new children, unless the plan lists `dependsOn` for that dependent child.
- Descendants: a recorded child that no longer exists and was split later is replaced by its current descendants.
- Refusals: existing member as a new child, separator, empty, or repeated split ids, and unknown plan children. Each fails before writing.
- Repeated split: keep the existing "not a member" error.
- Reorder: keep parallel grouping unless a build order is given.
- Separate finalize-split step; check-split read-only; responsibility required for every split child.

## Testing Decisions

- `test/21-nested-split-metadata.test.mjs` covers the delta scenarios.
- Isolated `npm test` and `openspec validate --all --strict`.
- Smoke test the realistic sequence in a scratch repo installed the way a user would.

## Out of Scope

- Changing the split workflow steps.
