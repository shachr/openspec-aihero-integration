## ADDED Requirements

### Requirement: Split reports a non-member target before plan errors
When `changeset update --split` names a target that is not a member after the same update's additions and removals, the command SHALL report that the target is not a member before reporting a missing responsibility or an unknown plan child. The command SHALL fail before changing anything.

#### Scenario: Split of an already split change into other children
- **WHEN** `part-a` was split into `part-a1` and `part-a2`, and `--split part-a:part-a3,part-a4` runs with a plan describing `part-a3` and `part-a4`
- **THEN** the command exits non-zero saying `part-a` is not a member, and nothing changes

#### Scenario: Repeated split without a plan
- **WHEN** the same split runs a second time with no plan or with an empty children list
- **THEN** the command exits non-zero saying the target is not a member, and nothing changes

#### Scenario: Target added or removed by the same update
- **WHEN** an update adds a change with `--add` and splits that change in the same command
- **THEN** the target counts as a member and the split proceeds
- **WHEN** an update removes the split target with `--remove` in the same command
- **THEN** the command exits non-zero saying the target is not a member, and nothing changes

#### Scenario: Invalid child ids on a split
- **WHEN** a split lists a new child id containing `/`, an empty id, or a repeated id
- **THEN** the command still refuses the split and names the invalid id, and nothing changes

### Requirement: Split without a build order orders dependent new children
When `changeset update --split` has no plan `buildOrder` and a target is split into new children that depend on each other, those children SHALL replace that step with consecutive steps ordered by their dependencies. Each child SHALL be in the earliest possible step, keeping `--split` order within a step. Other members of the target's step SHALL stay in the first new step. An explicit `buildOrder` SHALL be used as given.

#### Scenario: Dependent new child comes after its dependency
- **WHEN** the build order is `[["base"], ["reports"], ["final"]]` and `reports` is split into `markdown` and `summary`, where `markdown` depends on `summary`, with no `buildOrder` in the plan
- **THEN** the build order in `changeset.json` and the README is `[["base"], ["summary"], ["markdown"], ["final"]]`

#### Scenario: Independent new children stay parallel
- **WHEN** new children have no dependencies on each other, or omit `dependsOn`, or give an empty `dependsOn` list
- **THEN** all new children replace the target together in its existing parallel step

#### Scenario: Independent child alongside dependent children
- **WHEN** `reports` is split into `summary`, `markdown`, and `export`, and only `markdown` depends on `summary`
- **THEN** the new steps are `["summary", "export"]` followed by `["markdown"]`

#### Scenario: Chain and diamond of dependencies
- **WHEN** four new children are split such that `left` and `right` depend on `core`, and `top` depends on both `left` and `right`
- **THEN** the new steps are `["core"]`, `["left", "right"]`, and `["top"]`

#### Scenario: Dependencies on siblings outside the split
- **WHEN** a new child depends on an existing sibling outside the split
- **THEN** that dependency is stored as given and does not by itself separate or move build steps, and only dependencies among the new children determine the new steps

#### Scenario: Nested split
- **WHEN** a change that was created by an earlier split is itself split into dependent new children
- **THEN** only that change's step is replaced by the ordered new steps, and other steps and sibling metadata stay as before

#### Scenario: Split target shares a parallel step
- **WHEN** the build order is `[["base"], ["billing", "reports"], ["final"]]` and `reports` is split into `summary` and `markdown`, where `markdown` depends on `summary`
- **THEN** the build order is `[["base"], ["billing", "summary"], ["markdown"], ["final"]]`

#### Scenario: Split target comes before another member of its parallel step
- **WHEN** the build order is `[["reports", "billing"]]` and `reports` is split into `summary` and `markdown`, where `markdown` depends on `summary`
- **THEN** the build order is `[["summary", "billing"], ["markdown"]]`

#### Scenario: Explicit build order
- **WHEN** the split plan gives a `buildOrder`
- **THEN** the given build order is used, as before

#### Scenario: Later metadata update
- **WHEN** after a split was ordered automatically, an update changes only the purpose or reorders nothing
- **THEN** the build order stays the same

#### Scenario: Failure partway through an ordered split
- **WHEN** a split that orders dependent new children fails at commit, for example because a pre-commit hook rejects it
- **THEN** the command exits non-zero and the change-set files, including the previous build order, child folders, and HEAD are restored

### Requirement: Split refuses dependency cycles among new children
`changeset update --split` and `changeset create --replace-change` SHALL refuse a split whose new children form a dependency cycle, including a child that depends on itself, whether or not the plan gives a `buildOrder`. The error SHALL name every change in the cycle and say how to fix it. Nothing on disk SHALL change.

#### Scenario: Cycle of length two
- **WHEN** `summary` depends on `markdown` and `markdown` depends on `summary`
- **THEN** the command exits non-zero naming the cycle between `summary` and `markdown`, and nothing changes

#### Scenario: Cycle of length three
- **WHEN** `a` depends on `b`, `b` depends on `c`, and `c` depends on `a`
- **THEN** the command exits non-zero naming `a`, `b`, and `c` in a cycle, and nothing changes

#### Scenario: Self-dependency
- **WHEN** `summary` lists `summary` in its `dependsOn`
- **THEN** the command exits non-zero naming the cycle `summary -> summary`, and nothing changes

#### Scenario: Cycle mixed with other children
- **WHEN** `start` has no dependencies, `a` and `b` depend on each other, and `end` depends on `a` and `start`
- **THEN** the command exits non-zero naming only the cycle between `a` and `b`, and nothing changes

#### Scenario: Cycle in an initial split or with an explicit build order
- **WHEN** `changeset create --replace-change` or a split with an explicit `buildOrder` gives cyclic new children
- **THEN** the command exits non-zero naming the cycle, and no change-set directory or commit is created

### Requirement: Split combined with reorder respects dependencies among new children
When `changeset update` splits a change and uses `--reorder` without an explicit `buildOrder`, the new children SHALL be ordered automatically and the resulting parallel groups SHALL then be reordered as `--reorder` requires. If `--reorder` places a new child before another new child it depends on, the command SHALL refuse before changing anything, naming both changes and saying how to fix it.

#### Scenario: Reorder agrees with dependencies
- **WHEN** `reports` is split into `markdown` and `summary`, `markdown` depends on `summary`, and `--reorder base,summary,markdown,final` runs
- **THEN** the split succeeds with `summary` in a step before `markdown`

#### Scenario: Reorder contradicts dependencies
- **WHEN** the same split runs with `--reorder base,markdown,summary,final`
- **THEN** the command exits non-zero saying `markdown` is before `summary` and depends on it, and nothing changes

#### Scenario: Reorder only moves unrelated steps
- **WHEN** the same split runs with `--reorder summary,markdown,base,final`
- **THEN** the split succeeds, `base` moves, and `summary` remains before `markdown`

### Requirement: Initial split without a build order orders dependent children
When `changeset create --replace-change` has no `buildOrder` and one child depends on another child of the new change set, the command SHALL order the children into steps by their dependencies, putting each child in the earliest possible step. An explicit `buildOrder` SHALL be used as given.

#### Scenario: Create a change set by splitting into dependent children
- **WHEN** `changeset create --replace-change big --changes markdown,summary` runs with no `buildOrder` and `markdown` depends on `summary`
- **THEN** the build order in `changeset.json` and the README is `[["summary"], ["markdown"]]`

#### Scenario: Initial split with a dependency outside the new change set
- **WHEN** `changeset create --replace-change big --changes markdown,summary,export` runs, `markdown` depends on `summary` and `summary` depends on `big`
- **THEN** `summary` and `export` are in the first step and `markdown` is in the second, and the dependency on `big` is dropped as before

#### Scenario: Initial split without dependencies among children
- **WHEN** `changeset create --replace-change` has no `buildOrder` and no child depends on another child
- **THEN** each child is its own step in the listed order, as before

#### Scenario: Initial split with an explicit build order
- **WHEN** `changeset create --replace-change` gives a `buildOrder`
- **THEN** the given build order is used

#### Scenario: Initial ordered split fails at commit
- **WHEN** the commit for `changeset create --replace-change` with dependent children fails
- **THEN** the original change is restored and the new change set is removed

### Requirement: Split output shows the resulting build order
A successful `changeset update --split` and `changeset create --replace-change` SHALL include the resulting `buildOrder` in its output. A failed split whose target is not a member SHALL name the target and the change set, name the children if the target was split before, and say how to find the current changes to split.

#### Scenario: Successful split output
- **WHEN** a split succeeds
- **THEN** the command output shows the same build order as `changeset.json`

#### Scenario: Repeated split explains the next step
- **WHEN** `reports` was split into `markdown` and `summary`, and `reports` is split again
- **THEN** the error says `reports` is not a member, says it was split into `markdown` and `summary`, and points to the change-set README
