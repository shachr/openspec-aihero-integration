# golden-path-classification Specification

## Purpose

Classifies proposals against golden-path schema `description` fields and switches `.openspec.yaml` when exactly one matches.

## Requirements

### Requirement: Classifier switches preset in .openspec.yaml on single golden-path match
`openspec-aihero classify-schema` SHALL switch `.openspec.yaml` to `docs-only` or `bugfix` when exactly one golden-path schema matches and keep `aihero` otherwise, and OpenSpec SHALL resolve the switched preset cleanly.

#### Scenario: Docs-only proposal switches to docs-only preset
- **WHEN** a proposal only updates README documentation
- **THEN** `openspec-aihero classify-schema` switches `.openspec.yaml` to `preset: docs-only` and `openspec status` reports `schemaName: "docs-only"`
