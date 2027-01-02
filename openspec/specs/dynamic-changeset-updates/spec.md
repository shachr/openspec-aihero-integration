# dynamic-changeset-updates Specification

## Purpose

Keeps active change sets editable (add, remove, reorder, split) via `openspec-aihero changeset update` while synchronizing `x-change-set` fields and blocking edits once archived.

## Requirements

### Requirement: Active change sets support add, remove, reorder, and split with metadata sync
`openspec-aihero changeset update` SHALL apply add, split, remove, and reorder operations to active change sets, keep `x-change-set` synchronized on all affected retained changes, and exit non-zero if the change set is located under `openspec/changesets/archive/<slug>`. Updates SHALL NOT add a status field.

#### Scenario: Updating an active change set syncs x-change-set and archived set rejects edits
- **WHEN** `openspec-aihero changeset update` adds, splits, removes, and reorders changes, then the set is archived
- **THEN** active edits sync `changeset.json` and `.openspec.yaml`, and subsequent edits on the archived set exit non-zero

### Requirement: Splitting preserves the source in git history
`openspec-aihero changeset update --split` SHALL commit the source change folder as-is, then remove it, record its path, full commit sha, and a note that it is historical and not active in the change set README, and commit that result. It SHALL stage only the paths it touches, and SHALL fail clearly if git is unavailable or the directory is not a git repository.

#### Scenario: Split records both commits
- **WHEN** a source change with a proposal is split in a git repository
- **THEN** the preserve-origin commit and the split commit both exist, the source folder is gone, the README names the origin path and full sha, and `git show <sha>:<path>/proposal.md` returns the original proposal

#### Scenario: Split outside git
- **WHEN** split runs where git is unavailable or the directory is not a git repository
- **THEN** the command exits non-zero with a clear error and leaves the source folder in place

### Requirement: Change set update validates before writing
`openspec-aihero changeset update` SHALL validate every requested add, remove, split, and reorder before writing files or creating commits. A bad combined update SHALL change nothing.

#### Scenario: Bad reorder after an add
- **WHEN** an update adds a change and also requests an invalid reorder or split
- **THEN** the command exits non-zero, creates no files or commits, and leaves the change set unchanged

### Requirement: Change sets invoke git without a shell
Change-set commands SHALL invoke git with an argument array and `shell: false`.

#### Scenario: Change-set git call
- **WHEN** a change set runs a git command
- **THEN** git receives an argument array and no shell is used

### Requirement: Replace-change preserves the original in git history
`openspec-aihero changeset create --replace-change` SHALL preserve the original change with the same two commits used by split, remove it only after the preserve commit and only when it contains nothing beyond `.openspec.yaml` and `proposal.md`, and record the origin path and full commit sha in the change set README. It SHALL fail clearly and leave the original in place if git is unavailable or the directory is not a git repository.

#### Scenario: Replace-change records both commits
- **WHEN** changeset create replaces an existing change that contains only `.openspec.yaml` and `proposal.md` in a git repository
- **THEN** the preserve-origin commit and the replacement commit both exist, the original folder is gone, and the README names the origin path and full sha

#### Scenario: Replace-change outside git
- **WHEN** replace-change runs where the directory is not a git repository
- **THEN** the command exits non-zero and leaves the original change in place

### Requirement: Schema describes split preservation
The aihero schema SHALL describe splitting as preserving the source in git history, removing it right away only when it holds nothing beyond `.openspec.yaml` and/or `proposal.md`, and otherwise keeping it until `changeset finalize-split` deletes it after check-split passes.

#### Scenario: Stale split retention wording is gone
- **WHEN** the aihero schema describes splitting
- **THEN** it says the source is committed, removed right away only when it has nothing to move, and otherwise kept until finalize-split

### Requirement: Replace-change and split preflight git commits and roll back failures
changeset create --replace-change and changeset update --split SHALL check, before writing anything, that the directory is a git repository and that git var GIT_AUTHOR_IDENT and git var GIT_COMMITTER_IDENT succeed. If a commit still fails, the command SHALL remove every file and folder it created, restore the source change, undo commits it created, and exit non-zero. A retry after git can commit SHALL succeed.

#### Scenario: Missing git identity
- **WHEN** replace-change or split runs in a git repository where author or committer identity is unavailable
- **THEN** the command exits non-zero before writing, and the working tree and HEAD are unchanged

#### Scenario: Commit hook rejects the commit
- **WHEN** replace-change or split starts writing and a commit fails, including a failing pre-commit hook
- **THEN** created files and folders are removed, the source is restored, HEAD is unchanged, and the command exits non-zero

### Requirement: aihero proposal and grilling instructions define the 7-step split workflow
The `aihero` schema's `proposal` and `grilling` instructions SHALL define the 7-step split workflow (Steps 0–6): confirm the split plan with the user, commit the original, create children with `changeset create` (or `changeset update --split` for flat nested splits), allocate all existing artifacts, verify with `changeset check-split`, never archive the original, and resume each child at its next stage.

#### Scenario: Proposal and grilling instructions include all split workflow steps
- **WHEN** `schemas/aihero/schema.yaml` is loaded
- **THEN** the `proposal` instruction contains Steps 0 through 6, `check-split`, `Never archive the original`, and `Nested splits are flat`, and the `grilling` instruction references the 7-step split workflow and `check-split`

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

### Requirement: Split workflow Step 4 tells the agent to write each child's proposal
Step 4 of the 7-step split workflow in the `aihero` schema's `proposal` instruction SHALL tell the agent to write each child a vanilla proposal narrowed to its slice and SHALL state that the split command does not create `proposal.md`, because `changeset create --replace-change` and `changeset update --split` create each child folder with only `.openspec.yaml`.

#### Scenario: Agent reads Step 4 after a split
- **WHEN** the agent reads Step 4 of the split workflow in the `proposal` instruction
- **THEN** it says "Write each child a vanilla proposal narrowed to its slice (the command does not create proposal.md)." and does not say "Each child gets a vanilla proposal"

#### Scenario: Split creates children without proposals
- **WHEN** `changeset create --replace-change` splits a proposal-end change into children
- **THEN** each child folder contains `.openspec.yaml` and no `proposal.md`
