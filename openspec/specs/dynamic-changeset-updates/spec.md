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
