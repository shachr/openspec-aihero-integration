## ADDED Requirements

### Requirement: A split keeps an original that has artifacts to move
`changeset create --replace-change` and `changeset update --split` SHALL keep the original change folder when it contains anything beyond `.openspec.yaml` and `proposal.md`, and SHALL report it as retained with the next step. An original that contains only `.openspec.yaml` and/or `proposal.md` SHALL still be deleted right away.

#### Scenario: Splitting a grilled change keeps its artifacts
- **WHEN** `lists-sharing` contains `grilling-context.md`, `adrs/share-one-list.md`, and `glossary-delta.md`, and `changeset create --replace-change lists-sharing` runs
- **THEN** the command exits 0, reports `retainedOriginal`, and `openspec/changes/lists-sharing` still contains those files

#### Scenario: Proposal-end split deletes right away
- **WHEN** the original contains only `.openspec.yaml` and `proposal.md`
- **THEN** the split deletes the original folder

### Requirement: finalize-split deletes a kept original only after check-split passes
`openspec-aihero changeset finalize-split --original <id> [--children <a,b>]` SHALL run the check-split allocation check, using the children recorded in Split history when `--children` is omitted, and SHALL delete the original and commit the deletion only when that check passes. When the check fails it SHALL exit non-zero and keep the original.

#### Scenario: Finalize before items are moved
- **WHEN** the kept original has an ADR that no child contains and finalize-split runs
- **THEN** the command exits non-zero, reports that check-split failed, and the original remains

#### Scenario: Finalize after items are moved
- **WHEN** every ADR, glossary term, and grilling context from the kept original is allocated to the children and finalize-split runs
- **THEN** the command exits 0 and the original folder is deleted

### Requirement: Split input requires a responsibility for every child
`changeset create --replace-change` and `changeset update --split` SHALL require a non-empty `responsibility` for every child of the split in the `--plan` JSON, and SHALL exit non-zero before changing anything, naming each child whose responsibility is missing.

#### Scenario: Split without responsibilities
- **WHEN** `changeset create --replace-change mega --changes auth,billing` runs without a plan
- **THEN** the command exits non-zero with a message naming `auth` and `billing`, and no change set is created

### Requirement: check-split finds a deleted original through Split history
When the original folder no longer exists and `--commit` is omitted, `changeset check-split` SHALL read the original from the pre-split commit recorded for it in Split history.

#### Scenario: Deleted original without --commit
- **WHEN** the original was deleted by the split or by finalize-split and `changeset check-split --original <id> --children <a,b>` runs without `--commit`
- **THEN** check-split reads the original from the commit recorded in Split history and checks the allocation
