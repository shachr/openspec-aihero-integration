# dynamic-changeset-updates Specification

## Purpose

Allows active change sets under `openspec/changesets/<slug>` to be updated (add, remove, reorder, split) until archived while keeping the index and `x-change-set` fields synchronized.

## Requirements

### Requirement: Active change sets support add, remove, reorder, and split with metadata sync
`changeset.mjs update` SHALL support adding, removing, reordering, and splitting member changes in an active change set, updating both `changeset.json`/`README.md` and each affected change's `.openspec.yaml` `x-change-set` field.

#### Scenario: Adding, reordering, splitting, and removing syncs x-change-set
- **WHEN** `changeset.mjs update` adds `c`, splits `b` into `b1,b2`, removes `a`, and reorders the remaining members
- **THEN** `changeset.json` and `README.md` reflect the new order, `c`, `b1`, `b2` have `x-change-set: <slug>`, and `a` and `b` no longer have `x-change-set`

### Requirement: Archived change sets cannot be edited
`changeset.mjs update` SHALL fail with a clear error when targeting a change set that has already been moved to `openspec/changesets/archive/<slug>`.

#### Scenario: Updating an archived change set fails
- **WHEN** `changeset.mjs update` runs against an archived change set slug
- **THEN** the command exits non-zero explaining that the change set is already archived
