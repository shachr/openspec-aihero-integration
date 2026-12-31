# Proposal: change-folder-layout

## Why

AI Hero skills default to writing specs/issues under `.scratch/` and domain docs directly into root `GLOSSARY.md` and `docs/adr/`. All working artifacts for an active change must stay strictly inside `openspec/changes/<id>/` without clashing with OpenSpec's `specs/` delta directory.

## What Changes

- Add `src/check-layout.mjs` and wire `openspec-aihero check-layout` as a repository audit into the global CLI.
- Add behavioral CLI tests in `test/02-change-folder-layout.test.mjs`.


- Remove the PreToolUse hook: setup no longer writes Claude Code or Cursor hook entries, and `check-layout --hook` and `--no-hooks` are removed. The tracker configuration in `docs/agents/issue-tracker.md` and the schema instructions are the single mechanism.
- Keep `check-layout` as a repository audit, and also fail when ticket files live outside `openspec/changes/<id>/tickets/`.
- Replace the verify-only doctor warning with a check that the OpenSpec skills the flow needs (propose, apply, update, archive, verify) are available to Claude Code and Cursor, failing when a required skill is missing, and also checking explore and sync. `doctor --global` checks the machine-global locations.

- Make check-layout flag `specs/design.md` and a stray `spec.md` at the change root, because the AI Hero spec lives at `openspec/changes/<id>/design.md`.

- Print a PowerShell-safe workflow fix command on Windows.

- Document that setup enables missing OpenSpec workflows and keeps workflows the user already enabled.

## Capabilities

### New Capabilities

- `change-folder-layout`: Enforces via `openspec-aihero check-layout` that AI Hero writes grilling-context, unnumbered ADRs, glossary-delta, specs, and tickets only under `openspec/changes/<id>/`.

### Modified Capabilities

## Impact

- New `src/check-layout.mjs`, `src/cli.mjs`, `test/02-change-folder-layout.test.mjs`.
