# Proposal: archive-promote

## Why

During an active change, AI Hero grilling writes unnumbered ADRs under `openspec/changes/<id>/adrs/` and new terms to `glossary-delta.md` to avoid dirtying root docs for abandoned work. On archive, accepted ADRs must be numbered and moved to `docs/adr/` and the glossary delta merged into root `GLOSSARY.md` automatically via OpenSpec's built-in lifecycle triggers.

## What Changes

- Add `scripts/archive-promote.mjs` to number and move accepted ADRs into `docs/adr/NNNN-<slug>.md` (skipping rejected/deferred ones) and merge `glossary-delta.md` alphabetically into root `GLOSSARY.md`.
- Wire `archive-promote` into `templates/config.yaml` under OpenSpec's built-in `lifecycle:` block on `change.archive.before` (`mode: auto`).

## Capabilities

### New Capabilities

- `archive-promote`: Automatic archive-time promotion of accepted unnumbered ADRs and glossary-delta to root `docs/adr/` and `GLOSSARY.md` via OpenSpec `change.archive.before` lifecycle trigger.

### Modified Capabilities

## Impact

- New `scripts/archive-promote.mjs` and updated `templates/config.yaml`.
