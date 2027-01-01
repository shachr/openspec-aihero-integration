## ADDED Requirements

### Requirement: Split build orders cannot share a step between a new child and its dependency
`changeset update --split` and `changeset create --replace-change` SHALL refuse an explicit `buildOrder` that puts a new child in the same build step as another new child it depends on. A split combined with `--reorder` SHALL refuse a resulting build order that does the same. The error SHALL name both changes and say how to fix it. The command SHALL exit 1 and change nothing on disk.

#### Scenario: Nested split with a dependent child in the same step
- **WHEN** `reg-b` depends on `reg-a` and `changeset update --split` gives an explicit `buildOrder` containing `["reg-a", "reg-b"]`
- **THEN** the command exits 1, names both changes, says to move `reg-b` to a later step, omit `buildOrder` to order automatically, or remove the dependency, and changes nothing on disk

#### Scenario: Initial split with a dependent child in the same step
- **WHEN** `changeset create --replace-change` gives `"buildOrder": [["reg-b", "reg-a"]]` and `reg-b` depends on `reg-a`
- **THEN** the command exits 1 with an error naming both changes, and no change set or commit is created

#### Scenario: Three-way parallel step
- **WHEN** a parallel step contains `reg-a`, `reg-b`, and `reg-c`, and only `reg-c` depends on `reg-a`
- **THEN** the command refuses and names `reg-c` and `reg-a`

#### Scenario: Transitive dependency in the same step
- **WHEN** `reg-c` depends on `reg-b`, `reg-b` depends on `reg-a`, and one parallel step contains `reg-a` and `reg-c`
- **THEN** the command refuses the split and changes nothing

#### Scenario: Same step without a dependency
- **WHEN** a parallel step contains new children that do not depend on each other, or a new child and an existing sibling, and every dependent new child is in a later step than the new children it depends on
- **THEN** the split succeeds and stores the given build order

#### Scenario: Cycle still reported first
- **WHEN** new children form a dependency cycle and are listed in the same parallel step
- **THEN** the command reports the dependency cycle error and changes nothing

#### Scenario: Split with reorder
- **WHEN** a split is combined with `--reorder` and no `buildOrder`, and the reorder lists each dependency before its dependent
- **THEN** the dependent new child is stored in a later step than its dependency
- **WHEN** the build order resulting from that split and reorder would put a new child in the same step as a new child it depends on
- **THEN** the command refuses before writing anything

#### Scenario: Build order with a shared step together with reorder
- **WHEN** a split gives both `--reorder` and an explicit `buildOrder` that puts a dependent child in the same step as its dependency
- **THEN** the command refuses because of the explicit `buildOrder` and changes nothing
