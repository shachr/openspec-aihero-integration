## ADDED Requirements

### Requirement: Change-set updates merge plan children and keep sibling metadata
`changeset update` SHALL merge the children listed in `--plan` into the stored children by change id. A stored child that the plan does not list SHALL keep its responsibility and its dependencies, except where a dependency is remapped or names a removed change. A listed child SHALL take the fields the plan gives it and keep its stored value for any field the plan omits.

#### Scenario: Nested split keeps a sibling's responsibility
- **WHEN** a change set has `todo-lists` and `todo-list-sharing`, where `todo-list-sharing` has responsibility "Share a list with another person for reading" and depends on `todo-lists`, and `changeset update --split todo-lists:todo-list-management,todo-move --plan plan2.json` runs with a plan that lists only the two new children
- **THEN** `changeset.json` and the README still show `todo-list-sharing`'s responsibility "Share a list with another person for reading"

#### Scenario: Update with a plan that lists one child
- **WHEN** `changeset update --plan` lists only one existing child with a new responsibility
- **THEN** that child's responsibility changes and every other child's responsibility and dependencies stay as stored

### Requirement: Dependencies on a split change are remapped to all of its new children
When a split replaces a change, every dependency on the replaced change SHALL be replaced by all of the replaced change's new children, unless the plan gives that dependent child its own `dependsOn`. Dependencies among the new children SHALL come from the plan. A dependency on a removed change SHALL be dropped.

#### Scenario: Sibling depended on the split child
- **WHEN** `todo-list-sharing` depends on `todo-lists` and `todo-lists` is split into `todo-list-management` and `todo-move`
- **THEN** `todo-list-sharing` depends on `todo-list-management` and `todo-move`

#### Scenario: Plan overrides a sibling's dependencies
- **WHEN** the split plan lists `todo-list-sharing` with `dependsOn: ["todo-move"]`
- **THEN** `todo-list-sharing` depends only on `todo-move`

### Requirement: Edge cases of change-set updates keep metadata consistent or fail cleanly
`changeset update` SHALL keep child metadata consistent across repeated splits, parallel steps, combined operations, and repeated commands, and SHALL refuse invalid input before writing anything.

#### Scenario: Split, then split a new child again
- **WHEN** `todo-lists` is split into `todo-list-management` and `todo-move`, and then `todo-list-management` is split into `list-create` and `list-rename`
- **THEN** `todo-move` and `todo-list-sharing` keep their responsibilities, and dependencies on `todo-list-management` point to `list-create` and `list-rename`

#### Scenario: Split a sibling
- **WHEN** `todo-list-sharing` is split after `todo-lists` was split
- **THEN** `todo-list-management` and `todo-move` keep their responsibilities and dependencies

#### Scenario: Split a child in a parallel build step
- **WHEN** `notify` is in a parallel step with `billing` and is split into `email` and `sms`
- **THEN** `email` and `sms` replace `notify` in that parallel step, and `billing` keeps its responsibility and dependencies

#### Scenario: Split combined with reorder
- **WHEN** a split runs together with `--reorder`
- **THEN** the members follow the reorder and every remaining child's responsibility is kept, with dependencies on the split change remapped to all of its new children

#### Scenario: Split combined with remove
- **WHEN** a split runs together with `--remove` of a sibling
- **THEN** the removed sibling is gone, other siblings keep their responsibilities, and dependencies on the removed sibling are dropped

#### Scenario: Running the same split twice
- **WHEN** the same `--split todo-lists:todo-list-management,todo-move` runs a second time
- **THEN** the command exits non-zero saying `todo-lists` is not a member, and `changeset.json`, the README, and HEAD are unchanged

#### Scenario: Failure partway through a split
- **WHEN** a split's commit fails, for example because a pre-commit hook rejects it
- **THEN** the command exits non-zero and the change-set files, child folders, and HEAD are restored

#### Scenario: Empty or missing plan fields
- **WHEN** a split plan omits `children`, has an empty `children` list, or gives a new child an empty responsibility
- **THEN** the command exits non-zero naming the children whose responsibility is missing, and nothing changes

#### Scenario: Plan names an unknown child
- **WHEN** a plan's `children` list names a change that is not created or kept by the update
- **THEN** the command exits non-zero naming that unknown child, and nothing changes

#### Scenario: Names containing separators
- **WHEN** a split lists a new child id containing `/`, or an empty id from a trailing or doubled comma
- **THEN** the command exits non-zero naming the invalid id, and nothing changes

#### Scenario: Repeated split id
- **WHEN** a split lists the same new child id twice
- **THEN** the command exits non-zero naming the repeated id, and nothing changes

#### Scenario: Split names an existing member as a new child
- **WHEN** `--split billing:auth,b2` runs and `auth` is already a member
- **THEN** the command exits non-zero naming `auth` as already a member, and nothing changes

### Requirement: Reorder keeps parallel build steps
`changeset update --reorder` SHALL keep the existing parallel grouping of the build order unless a build order is given. Members that shared a build step SHALL stay in one step, ordered as the reorder lists them, and steps SHALL be ordered by the earliest reorder position of their members.

#### Scenario: Reorder keeps a parallel step
- **WHEN** the build order is `[["todo-move"], ["todo-list-management", "share-link"], ["share-revoke"]]` and `--reorder share-revoke,share-link,todo-list-management,todo-move` runs
- **THEN** the build order is `[["share-revoke"], ["share-link", "todo-list-management"], ["todo-move"]]`

#### Scenario: Reorder with a build order
- **WHEN** `--reorder` runs together with a plan that gives `buildOrder`
- **THEN** the given build order is used
