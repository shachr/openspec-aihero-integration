# Proposal: golden-path-classification

## Why

Not every change needs full AI Hero contract grilling and `/to-spec`. Isolated bug fixes and documentation-only edits should be classified at the end of the proposal stage and switched to a lighter golden-path schema when exactly one matches.

## What Changes

- Add two golden-path example schemas: `schemas/bugfix/` and `schemas/docs-only/`, each with explicit match criteria in its `description` field.
- Update `schemas/aihero/schema.yaml` proposal `instruction` to classify against available schema descriptions, switch `.openspec.yaml` when exactly one matches, and inform the user.
- Add `scripts/classify-schema.mjs` to deterministically classify proposals and update `.openspec.yaml`.

## Capabilities

### New Capabilities

- `golden-path-classification`: Proposal-stage classification against available schema descriptions that switches `.openspec.yaml` when exactly one golden-path schema matches and informs the user.

### Modified Capabilities

## Impact

- New schemas `schemas/bugfix/` and `schemas/docs-only/`, updated `schemas/aihero/schema.yaml`, new `scripts/classify-schema.mjs`.
