# Proposal: change-set-support

## Why

Oversized proposals bundling multiple independently shippable capabilities should decompose into linked change sets under `openspec/changesets/<slug>` using Addy Osmani's Phase 0 Scope Check criteria and auto-archive once all member changes are archived.

## What Changes

- Add `src/changeset.mjs` (`create`, `check-archive`) wired to `openspec-aihero changeset`.
- Add Phase 0 Scope Check and `x-change-set` instructions to `schemas/aihero/schema.yaml`.
- Add `change.archive.completed` (`mode: auto`) trigger to `presets/aihero.yaml`.
- Add behavioral test `test/08-change-set-support.test.mjs`.

- Use only the change set's folder location to represent whether it is active or archived; store no change-set status.
- Extend `openspec-aihero archive` to run `changeset check-archive` after a successful OpenSpec archive.

- Keep the terminal archive fixture valid when archive preflight checks spec coverage, by writing `design.md` with an empty coverage section for changes that skip specs.

## Capabilities

### New Capabilities

- `change-set-support`: Creates and links multi-change sets via `openspec-aihero changeset create` and auto-archives them via `presets/aihero.yaml` `change.archive.completed`.

### Modified Capabilities

## Impact

- New `src/changeset.mjs`, updated `schemas/aihero/schema.yaml` and `presets/aihero.yaml`, new `test/08-change-set-support.test.mjs`.
