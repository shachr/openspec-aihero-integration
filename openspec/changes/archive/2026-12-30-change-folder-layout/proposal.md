# Proposal: change-folder-layout

## Why

AI Hero skills default to writing specs/issues under `.scratch/` and domain docs directly into root `GLOSSARY.md` and `docs/adr/`. In OpenSpec, all working artifacts for an active change must stay isolated inside `openspec/changes/<id>/` without clashing with OpenSpec's `specs/` delta directory.

## What Changes

- Add `scripts/check-layout.mjs` supporting both CLI layout auditing and PreToolUse hook rewriting/denial for Claude Code and Cursor.
- Enforce that `grilling-context.md`, unnumbered `adrs/*.md`, `glossary-delta.md`, `spec.md`, and `tickets/*.md` stay strictly inside `openspec/changes/<id>/`.

## Capabilities

### New Capabilities

- `change-folder-layout`: Enforces that AI Hero writes grilling-context, unnumbered ADRs, glossary-delta, specs, and tickets only under `openspec/changes/<id>/`.

### Modified Capabilities

## Impact

- New script `scripts/check-layout.mjs`.
