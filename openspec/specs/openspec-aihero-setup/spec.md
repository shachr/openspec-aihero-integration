# openspec-aihero-setup Specification

## Purpose

Links a target repository to the pinned `aihero` OpenSpec preset, enforces the local markdown issue tracker under `openspec/changes/<id>/`, and verifies health with `openspec-aihero doctor` without copying scripts or schemas into the target repo.

## Requirements

### Requirement: Setup links the OpenSpec preset without copying files into the target repo
`openspec-aihero setup` SHALL write a pinned `presets:` entry into `openspec/config.yaml`, write `docs/agents/issue-tracker.md` and `docs/agents/domain.md`, run `openspec-aihero doctor`, and SHALL NOT copy schemas or scripts into the target repository.

#### Scenario: Path-linked preset resolves in OpenSpec CLI
- **WHEN** `openspec-aihero setup --target <repo> --path <collection>` runs after `openspec-aihero install`
- **THEN** `openspec new change` in `<repo>` creates a change with `preset: aihero` and neither `openspec/schemas/` nor `scripts/` is created in `<repo>`

### Requirement: Setup fails clearly when required settings are overridden
`openspec-aihero setup` SHALL exit non-zero without `--force` if `docs/agents/issue-tracker.md` overrides the tracker to GitHub/GitLab/`.scratch/` or if `openspec/config.yaml` pins an incompatible schema.

#### Scenario: GitHub issue tracker override fails without force
- **WHEN** `docs/agents/issue-tracker.md` configures `gh issue create` and `openspec-aihero setup` runs without `--force`
- **THEN** setup exits non-zero explaining the overridden setting

### Requirement: Setup points agent instruction files to the issue tracker
`openspec-aihero setup` SHALL ensure both root `AGENTS.md` and `CLAUDE.md` point to `docs/agents/issue-tracker.md`, creating either file when missing and preserving surrounding user content. A `CLAUDE.md` that imports `AGENTS.md` with `@AGENTS.md` SHALL be left unchanged when `AGENTS.md` contains the pointer. Rerunning setup SHALL add no duplicates.

#### Scenario: Only one agent instruction file exists
- **WHEN** a repository has only `CLAUDE.md` and setup runs twice
- **THEN** `CLAUDE.md` contains one pointer block, its existing content is preserved, and `AGENTS.md` is created with the same pointer

### Requirement: Doctor recommends setup when the preset is not linked
When a repository does not link the `aihero` preset, `openspec-aihero doctor` SHALL fail and tell the user to run `openspec-aihero setup` first.

#### Scenario: Repository without preset
- **WHEN** doctor runs in a repository without the preset link
- **THEN** it exits non-zero and says to run `openspec-aihero setup` first

### Requirement: Setup preserves OpenSpec-managed skills
`openspec-aihero setup` SHALL leave every `openspec-*` skill installed by OpenSpec unchanged.

#### Scenario: Setup after OpenSpec init
- **WHEN** OpenSpec initializes a repository with Claude Code and Cursor skills and setup then runs
- **THEN** all `openspec-*` skill files and links remain unchanged

### Requirement: Doctor checks tracker configuration and agent pointers
In repository mode, `openspec-aihero doctor` SHALL fail when `docs/agents/issue-tracker.md` is missing or does not configure local markdown under `openspec/changes/<id>/`, including `design.md` and `tickets/`, while forbidding `.scratch` and `gh` or `glab` issues. It SHALL also fail when `AGENTS.md` or `CLAUDE.md` does not point to the tracker, unless `CLAUDE.md` imports an `AGENTS.md` that contains the pointer. Each failure SHALL recommend `openspec-aihero setup`.

#### Scenario: Tracker configuration is missing
- **WHEN** doctor runs in a repository without a valid local tracker configuration
- **THEN** doctor exits non-zero and recommends `openspec-aihero setup`

#### Scenario: Agent pointer is missing
- **WHEN** either agent instruction file lacks the tracker pointer and `CLAUDE.md` does not import a configured `AGENTS.md`
- **THEN** doctor exits non-zero and recommends `openspec-aihero setup`

### Requirement: Setup reports doctor results
`openspec-aihero setup` SHALL print doctor failures and warnings together with their fix commands instead of only reporting that doctor passed. Setup SHALL exit non-zero when doctor fails.

#### Scenario: Doctor reports a warning during setup
- **WHEN** setup completes its writes and doctor returns a warning
- **THEN** setup prints the warning and its fix command

#### Scenario: Doctor fails during setup
- **WHEN** setup completes its writes and doctor fails
- **THEN** setup prints each failure and its fix command and exits non-zero

### Requirement: Setup writes portable preset paths
When setup links a local preset path, it SHALL write that repo-relative or absolute path with forward slashes.

#### Scenario: Windows preset path uses forward slashes
- **WHEN** setup links a preset path that contains backslashes
- **THEN** `openspec/config.yaml` stores the path with forward slashes
