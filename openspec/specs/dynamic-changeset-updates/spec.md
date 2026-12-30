# dynamic-changeset-updates Specification

## Purpose

Keeps active change sets editable (add, remove, reorder, split) via `openspec-aihero changeset update` while synchronizing `x-change-set` fields and blocking edits once archived.

## Requirements

### Requirement: Active change sets support add, remove, reorder, and split with metadata sync
`openspec-aihero changeset update` SHALL apply add, split, remove, and reorder operations to active change sets, keep `x-change-set` synchronized on all affected retained changes, and exit non-zero if the change set is located under `openspec/changesets/archive/<slug>`. Updates SHALL NOT add a status field.

#### Scenario: Updating an active change set syncs x-change-set and archived set rejects edits
- **WHEN** `openspec-aihero changeset update` adds, splits, removes, and reorders changes, then the set is archived
- **THEN** active edits sync `changeset.json` and `.openspec.yaml`, and subsequent edits on the archived set exit non-zero

### Requirement: Splitting cleans up empty source changes
`openspec-aihero changeset update --split` SHALL remove the source change folder if it contains only `.openspec.yaml`, only `proposal.md`, or only those two files. If the source contains any other files or is a symbolic link, the command SHALL keep it and warn the user to transfer its remaining content to the replacement changes.

#### Scenario: Split removes a source stub
- **WHEN** a source change contains only `.openspec.yaml` and optionally `proposal.md` and is split into replacement changes
- **THEN** the source change folder is removed and the command reports its removal

#### Scenario: Split preserves a source with artifacts
- **WHEN** a source change contains additional artifacts and is split
- **THEN** the source folder is retained and a warning explains the next steps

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
