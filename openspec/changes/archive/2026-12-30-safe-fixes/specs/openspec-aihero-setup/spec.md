# Spec Delta

## MODIFIED Requirements

### Requirement: Setup links the OpenSpec preset without copying files into the target repo
`openspec-aihero setup` SHALL write a pinned `presets:` entry into `openspec/config.yaml`, create `docs/agents/issue-tracker.md` and `docs/agents/domain.md` when missing, run `openspec-aihero doctor`, and SHALL NOT copy schemas or scripts into the target repository.

#### Scenario: Path-linked preset resolves in OpenSpec CLI
- **WHEN** `openspec-aihero setup --target <repo> --path <collection>` runs after `openspec-aihero install`
- **THEN** `openspec new change` in `<repo>` creates a change with `preset: aihero` and neither `openspec/schemas/` nor `scripts/` is created in `<repo>`

## ADDED Requirements

### Requirement: Setup preserves existing agent documents
Setup SHALL leave an existing docs/agents/domain.md unchanged, and SHALL leave an existing compatible docs/agents/issue-tracker.md unchanged, unless --force is given. Setup SHALL create either file from its template when missing. With --force, setup SHALL write both templates. Repeated setup SHALL be byte-stable.

#### Scenario: Existing domain document
- **WHEN** a repository has an existing docs/agents/domain.md and setup runs without --force
- **THEN** setup keeps that file byte-for-byte and a second run leaves the repository unchanged

#### Scenario: Existing compatible tracker
- **WHEN** a repository has a customized compatible docs/agents/issue-tracker.md and setup runs without --force
- **THEN** setup keeps that file byte-for-byte

#### Scenario: Explicit force
- **WHEN** setup runs with --force
- **THEN** setup writes the templates for docs/agents/domain.md and docs/agents/issue-tracker.md

### Requirement: Setup keeps an existing preset selection
When setup reruns without --use on an existing matching preset link, it SHALL keep that link's enabled presets and add aihero only if it is absent. An explicit --use SHALL set the given list.

#### Scenario: Rerun without use
- **WHEN** a repository links only aihero and bugfix and setup reruns without --use
- **THEN** the repository still links only aihero and bugfix

### Requirement: Doctor tracker failure recommends a safe fix
When the repository tracker configuration is missing or invalid, doctor SHALL name docs/agents/issue-tracker.md. If the file is missing, doctor SHALL recommend plain setup. If it exists but is incomplete, doctor SHALL recommend editing that file to keep its content.

#### Scenario: Missing or invalid tracker configuration
- **WHEN** doctor finds a missing or incomplete tracker configuration
- **THEN** doctor fails, names that file, and recommends setup for a missing file or a manual edit for an existing file

## REMOVED Requirements

### Requirement: Doctor tracker failure names the file and force fix
**Reason**: A pasted fix must not overwrite user files.
**Migration**: Follow the safe tracker fix printed by doctor.
