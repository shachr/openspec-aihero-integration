# change-folder-layout Specification

## Purpose

Ensures all AI Hero working outputs during an active change are confined to `openspec/changes/<id>/` via the global `openspec-aihero check-layout` subcommand.

## Requirements

### Requirement: Layout audit rejects leaked or clashing outputs
`openspec-aihero check-layout --repo <dir> --change <id>` SHALL exit non-zero when `.scratch/` exists, when `grilling-context.md` or `glossary-delta.md` exist at repo root, when `specs/design.md` exists, when a stray `spec.md` exists at the change root, or when any ADR in `adrs/` has a numeric prefix.

#### Scenario: Numbered ADR or scratch directory fails layout audit
- **WHEN** `openspec/changes/<id>/adrs/0001-bad.md` or `.scratch/` exists
- **THEN** `openspec-aihero check-layout` exits non-zero reporting the violation

### Requirement: Layout audit checks ticket locations
`openspec-aihero check-layout --repo <dir> --change <id>` SHALL exit non-zero when tickets live outside `openspec/changes/<id>/tickets/`, including an `issues/` directory inside the change folder or numbered ticket files elsewhere in the change folder.

#### Scenario: Tickets written to an issues directory fail the audit
- **WHEN** `openspec/changes/<id>/issues/01-first.md` or a numbered ticket file outside `tickets/` exists
- **THEN** `openspec-aihero check-layout` exits non-zero and reports the ticket path

### Requirement: No PreToolUse layout hook
The integration SHALL NOT install or provide a PreToolUse hook. `openspec-aihero setup` SHALL NOT create or modify `.claude/settings.json` or `.cursor/hooks.json`, and the CLI SHALL NOT provide `setup-hooks`, `--no-hooks`, or `check-layout --hook`. The tracker configuration in `docs/agents/issue-tracker.md` and the schema instructions are the single mechanism that keeps AI Hero outputs inside the change folder.

#### Scenario: Setup leaves hook configuration alone
- **WHEN** `openspec-aihero setup` runs in a repository
- **THEN** it does not create or modify Claude Code or Cursor hook configuration, and `--no-hooks` and `check-layout --hook` are rejected as unknown options

### Requirement: Doctor checks required OpenSpec workflows
`openspec-aihero doctor` SHALL check that `propose`, `apply`, `update`, `archive`, and `verify` are available to both Claude Code and Cursor, in skill or legacy command form. A missing required workflow SHALL fail and print the fix `openspec config set workflows '["propose","explore","apply","update","sync","archive","verify"]' && openspec config set profile custom && openspec update`. A missing `explore` or `sync` SHALL be a warning. `doctor --global` SHALL check machine-global locations only.

#### Scenario: Required workflow missing
- **WHEN** doctor runs and either Claude Code or Cursor cannot find a required OpenSpec workflow
- **THEN** doctor exits non-zero, names the workflow and tool, and prints the fix commands

#### Scenario: Optional workflow missing
- **WHEN** the required workflows are available but `explore` or `sync` is missing
- **THEN** doctor reports a warning and does not fail because of it

#### Scenario: Global doctor checks machine-global skills
- **WHEN** `openspec-aihero doctor --global` runs
- **THEN** it checks the OpenSpec workflows in machine-global locations and skips repository checks

### Requirement: Workflow fix command is safe on Windows
When doctor reports missing OpenSpec workflows on Windows, the fix command SHALL use PowerShell-safe quoting and SHALL NOT depend on `&&`.

#### Scenario: Windows fix command avoids POSIX shell operators
- **WHEN** the workflow fix command is generated for `win32`
- **THEN** it uses semicolons between commands and keeps the workflows JSON in single quotes

### Requirement: Setup skill describes automatic workflow enablement
The setup skill SHALL say that setup enables missing OpenSpec workflows and keeps workflows the user already enabled.

#### Scenario: Setup skill mentions automatic workflow enablement
- **WHEN** the setup skill describes doctor workflow failures
- **THEN** it says setup enables missing workflows and keeps existing ones
