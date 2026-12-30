# Proposal: change-set-support

## Why

Oversized proposals that bundle multiple independently shippable capabilities should not be forced into one monolithic OpenSpec change. Using Addy Osmani's Phase 0 Scope Check criteria, agents need a structured way to decompose them into a linked change set under `openspec/changesets/<slug>` and automatically archive the change set once all member changes are archived.

## What Changes

- Update `schemas/aihero/schema.yaml` proposal `instruction` with Addy Osmani's Phase 0 Scope Check detection criteria and a clear explanation of `x-change-set: <slug>` in `.openspec.yaml`.
- Add `scripts/changeset.mjs` implementing `create` (creates `openspec/changesets/<slug>/`, links child changes with `x-change-set: <slug>`, removes original oversized change) and `check-archive` (auto-moves completed change sets to `openspec/changesets/archive/<slug>`).
- Add `changeset-auto-archive` to `templates/config.yaml` on `change.archive.completed` (`mode: auto`).

## Capabilities

### New Capabilities

- `change-set-support`: Creates and links multi-change sets under `openspec/changesets/<slug>` via `x-change-set: <slug>` when Phase 0 Scope Check triggers, and auto-archives them on `change.archive.completed` once all member changes are archived.

### Modified Capabilities

## Impact

- Updated `schemas/aihero/schema.yaml`, `templates/config.yaml`, new `scripts/changeset.mjs`.
