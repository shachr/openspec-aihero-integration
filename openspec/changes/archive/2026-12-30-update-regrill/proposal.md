# Proposal: update-regrill

## Why

When requirements evolve mid-change via `openspec-update-change`, hand-editing `spec.md` causes `spec.md` to drift from `grilling-context.md`. Augmenting `grilling-context.md`, deleting stale `spec.md`, and re-running `/to-spec` guarantees `spec.md` always reflects the complete persisted interview.

## What Changes

- Add `scripts/update-regrill.mjs` to append a dated update round to `grilling-context.md`, re-validate mandatory contract rules (rolling back on failure), and delete stale `spec.md` so OpenSpec marks `to-spec` ready for regeneration.
- Document the `openspec-update-change` re-grill path in `schemas/aihero/schema.yaml` (`to-spec` instruction).

## Capabilities

### New Capabilities

- `update-regrill`: Augments `grilling-context.md`, deletes stale `spec.md`, and triggers fresh `/to-spec` synthesis after `openspec-update-change`.

### Modified Capabilities

## Impact

- New `scripts/update-regrill.mjs` and updated `schemas/aihero/schema.yaml`.
