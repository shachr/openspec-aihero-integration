# Proposal: classifier-linked-presets

## Why

classify-schema reads schemas bundled with the installed CLI and repo-local schemas, ignoring the presets linked in the repository's OpenSpec config. A repository that links only aihero and bugfix is still offered docs-only, and descriptions can differ from those at the pinned commit.

## What Changes

- Read classification schemas only from the presets that the repository links and lists in use.
- Let OpenSpec download and validate linked presets, and read their schemas from OpenSpec's cache or the linked local folder.
- Fail with a fix when no presets are linked or a linked collection cannot be resolved.
- **BREAKING**: stop reading bundled schemas and repo-local openspec/schemas overrides for classification, and require linked presets.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- golden-path-classification: Classification uses only the repository's linked presets.

## Impact

src/classify-schema.mjs, src/cli.mjs, tests, and README.md. The agent still judges classification.
