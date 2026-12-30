# update-regrill Specification

## Purpose

Ensures mid-change updates augment `grilling-context.md`, remove stale `spec.md`, and regenerate a fresh `spec.md` via `/to-spec`.

## Requirements

### Requirement: Update re-grill augments grilling-context.md and deletes stale spec.md
`update-regrill.mjs` SHALL append the new interview round to `openspec/changes/<id>/grilling-context.md`, validate that mandatory contract sections remain valid, and delete `openspec/changes/<id>/spec.md` so `to-spec` becomes ready again in OpenSpec.

#### Scenario: Updating a change removes stale spec.md
- **WHEN** `update-regrill.mjs` runs with a valid delta on a change that already has `spec.md`
- **THEN** `grilling-context.md` contains the appended update round, `spec.md` is deleted, and `openspec status` marks `to-spec` as `ready`
