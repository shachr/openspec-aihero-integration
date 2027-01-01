## MODIFIED Requirements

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
