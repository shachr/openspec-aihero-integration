# Proposal: golden-path-classification

## Why

Isolated bug fixes and documentation-only edits should be classified at the end of the proposal stage and switched to a lighter golden-path preset/schema when exactly one matches, without copying schemas into target repos.

## What Changes

- Add `schemas/bugfix/`, `schemas/docs-only/`, `presets/bugfix.yaml`, and `presets/docs-only.yaml` to the preset collection.
- Update `src/setup.mjs` to link `use: [aihero, bugfix, docs-only]` by default.
- Add `src/classify-schema.mjs` and wire `openspec-aihero classify-schema` into the global CLI.
- Add behavioral test `test/06-golden-path-classification.test.mjs`.

- Add `openspec-aihero classify-schema --promote <id>` to switch a golden-path change back to `aihero`, keeping proposal.md, dropping the golden-path tasks.md, and refusing if apply has started.
- Add disqualifiers to the bugfix and docs-only specs and tasks instructions, telling the agent to stop and run `--promote` when it hits one.
- Add `openspec-aihero classify-schema --check-fit --change <id>`, which fails on strong signals that a golden-path change does not fit and skips aihero changes.

- Add an auto change.apply.before action to presets/bugfix.yaml and presets/docs-only.yaml that runs check-layout and classify-schema --check-fit; a fit failure blocks apply and tells the agent to run --promote.
- Add the instruction "run classify-schema --check-fit; if it fails, stop and run --promote" to the bugfix specs and tasks artifacts and the docs-only tasks artifact, which also covers updates.
- Add "needs non-trivial design decisions (alternatives, architecture)" to the bugfix disqualifiers. The fit check is not added to the review gate or archive.
- Make classify-schema --promote output, and the aihero grilling instruction when the change was promoted, say that existing delta specs came from the golden path and must be revisited after grilling.

- Extend classify-schema --check-fit to scan the proposal's What Changes section, or the whole proposal when that section is absent, for new capabilities, new APIs or endpoints, events, DB migrations or schema changes, and non-trivial design decisions, and for runtime code changes in docs-only changes.

## Capabilities

### New Capabilities

- `golden-path-classification`: Proposal-stage classification via `openspec-aihero classify-schema` switching `.openspec.yaml` when exactly one golden-path preset/schema matches.

### Modified Capabilities

## Impact

- New golden-path schemas and presets, `src/classify-schema.mjs`, updated `schemas/aihero/schema.yaml`, `test/06-golden-path-classification.test.mjs`.
