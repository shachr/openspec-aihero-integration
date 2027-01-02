# Design: safe-fixes

## Context

OpenSpec 2.5.0 stores workflow settings globally for both repository and global doctor checks. Its config list command can return defaults when the config file is invalid.

## Decisions

- Read workflows through openspec config path and openspec config list --json, running in the repository for repository checks and outside it for global checks. Verify the underlying file so invalid content is not mistaken for defaults.
- Append only missing required workflows, preserving existing order. For an optional-workflow-only warning, recommend setup, which merges all missing workflows dynamically.
- Preserve every existing domain.md unless --force, because domain documents are repository-specific and scripts cannot judge their compatibility. Preserve compatible existing tracker files too, so suggested setup commands do not erase customizations.
- Preserve an existing preset selection when setup omits --use.
- Change other destructive suggestions to recommend manual edits or backups before replacement.

## Consequences

Users who intentionally want to replace existing agent documents must pass --force.
