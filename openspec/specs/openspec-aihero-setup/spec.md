# openspec-aihero-setup Specification

## Purpose

Provides a single opinionated setup entry point that configures a repository for the OpenSpec + AI Hero integration and fails clearly if required settings or skills are missing or overridden.

## Requirements

### Requirement: Setup verifies required AI Hero skills
The setup command SHALL verify that required AI Hero skills (`grill-with-docs`, `to-spec`, `to-tickets`, `implement-spec`, `code-review`, `tdd`, `domain-modeling`) are installed in a recognized skills directory and SHALL exit non-zero with a clear list of missing skills if any are absent.

#### Scenario: Missing AI Hero skills fail clearly
- **WHEN** setup runs against a target repository with no AI Hero skills installed
- **THEN** setup exits non-zero and prints the exact missing skill names and installation instructions

#### Scenario: Present AI Hero skills pass verification
- **WHEN** all required AI Hero skills exist in a configured or default skills directory
- **THEN** setup succeeds and reports all required skills verified

### Requirement: Setup enforces local markdown issue tracker path
The setup command SHALL write `docs/agents/issue-tracker.md` configured for local markdown tracking under `openspec/changes/<id>/` and SHALL fail clearly if an existing file overrides the tracker to an incompatible location unless `--force` is passed.

#### Scenario: Incompatible existing issue tracker fails without force
- **WHEN** `docs/agents/issue-tracker.md` already configures GitHub Issues or `.scratch/` and setup runs without `--force`
- **THEN** setup exits non-zero explaining the overridden setting

#### Scenario: Setup writes tracker and project config
- **WHEN** setup runs on a clean OpenSpec repository with required skills present
- **THEN** it writes `docs/agents/issue-tracker.md`, `docs/agents/domain.md`, `openspec/config.yaml`, and copies or symlinks shared schemas into `openspec/schemas/`
