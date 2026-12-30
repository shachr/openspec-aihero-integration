# change-folder-layout Specification

## Purpose

Ensures all AI Hero working outputs during an active change are confined to `openspec/changes/<id>/` with unnumbered ADRs and no `specs/spec.md` clash.

## Requirements

### Requirement: Audit rejects leaked or clashing AI Hero outputs
The layout auditor SHALL fail when `.scratch/` exists at the repository root, when `grilling-context.md` or `glossary-delta.md` exist at the repository root, when `openspec/changes/<id>/specs/spec.md` exists, or when any file in `openspec/changes/<id>/adrs/` has a numeric prefix.

#### Scenario: Clean change folder passes audit
- **WHEN** `grilling-context.md`, `glossary-delta.md`, `spec.md`, and unnumbered `adrs/use-postgres.md` live only under `openspec/changes/<id>/`
- **THEN** the layout audit succeeds with exit code 0

#### Scenario: Leaked scratch folder or numbered ADR fails audit
- **WHEN** `.scratch/` exists or `openspec/changes/<id>/adrs/0001-foo.md` exists
- **THEN** the layout audit exits non-zero and reports each violation

### Requirement: Hook rewrites AI Hero paths into the active change folder
The layout hook SHALL rewrite `.scratch/<slug>/spec.md`, `.scratch/<slug>/issues/*`, and `openspec/changes/<id>/specs/spec.md` into `openspec/changes/<id>/` and SHALL deny `gh issue create` / `glab issue create` commands for both Claude Code and Cursor formats.

#### Scenario: Scratch spec path rewritten
- **WHEN** a tool attempts to write `.scratch/feat/spec.md` while active change is `my-change`
- **THEN** the hook rewrites the target path to `openspec/changes/my-change/spec.md`
