## ADDED Requirements

### Requirement: Explicit build order cannot put a new child before its dependency
`changeset update --split` and `changeset create --replace-change` SHALL refuse an explicit `buildOrder` that puts a new child in an earlier build step than another new child it depends on. The error SHALL name both changes and say to reorder `buildOrder`, omit `buildOrder` to order automatically, or remove the dependency. The command SHALL exit 1 and change nothing on disk.

#### Scenario: Nested split with a reversed build order
- **WHEN** `reports` is split into `reg-a` and `reg-b`, `reg-b` depends on `reg-a`, and the plan gives a `buildOrder` with `reg-b` in an earlier step than `reg-a`
- **THEN** the command exits 1 with an error naming `reg-b` and `reg-a` and the three ways to fix it, and nothing on disk changes

#### Scenario: Initial split with a reversed build order
- **WHEN** `changeset create --replace-change` creates `reg-a` and `reg-b`, `reg-b` depends on `reg-a`, and the plan gives `"buildOrder": [["reg-b"], ["reg-a"]]`
- **THEN** the command exits 1 with the same kind of error, and no change set or commit is created

#### Scenario: Build order agrees with dependencies
- **WHEN** the explicit `buildOrder` puts `reg-a` in an earlier step than `reg-b`, including with other steps between them
- **THEN** the split succeeds and stores the given build order

#### Scenario: Partial build order
- **WHEN** the explicit `buildOrder` lists `reg-b` and omits other members, and the omitted `reg-a` would be appended as a later step
- **THEN** the command refuses the split based on the build order that would be stored

#### Scenario: Dependencies on siblings outside the split
- **WHEN** a new child depends on an existing sibling outside the split, or an existing sibling depends on the split change
- **THEN** the explicit build order is checked only against dependencies among the new children, matching the existing `--reorder` check

#### Scenario: Cycle combined with build order
- **WHEN** the new children form a dependency cycle and the plan also gives a `buildOrder`
- **THEN** the command reports the dependency cycle error and changes nothing

#### Scenario: Build order together with reorder
- **WHEN** a split gives both an explicit `buildOrder` and `--reorder`
- **THEN** the command checks the explicit `buildOrder`, because that determines the stored build order

#### Scenario: Create without a split
- **WHEN** `changeset create` runs without `--replace-change` and gives a `buildOrder`
- **THEN** the command keeps its previous behavior

#### Scenario: Update without a split
- **WHEN** `changeset update` gives a `buildOrder` without `--split`
- **THEN** the command keeps its previous behavior
