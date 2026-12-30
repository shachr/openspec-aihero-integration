# golden-path-classification Specification

## Purpose

Classifies a written proposal against available golden-path schema `description` fields and switches `.openspec.yaml` when exactly one matches.

## Requirements

### Requirement: Golden-path schemas declare match criteria in description
The repository SHALL ship `bugfix` and `docs-only` golden-path schemas whose `description` fields clearly state their match criteria.

#### Scenario: OpenSpec lists golden-path schemas with descriptions
- **WHEN** `openspec schemas` runs in a configured repository
- **THEN** `aihero`, `bugfix`, and `docs-only` are all listed with their descriptions

### Requirement: Proposal stage switches schema only on an exact single match
The classifier SHALL switch `schema:` in `.openspec.yaml` and inform the user when exactly one golden-path schema matches, and SHALL keep `aihero` when zero or multiple schemas match.

#### Scenario: Docs-only proposal switches to docs-only schema
- **WHEN** a proposal describes updating README documentation with no runtime code changes
- **THEN** `classify-schema.mjs` switches `.openspec.yaml` to `schema: docs-only` (with `skip_specs: true`) and reports the decision

#### Scenario: Feature proposal keeps aihero schema
- **WHEN** a proposal introduces a new API endpoint and DB migration
- **THEN** `classify-schema.mjs` keeps `schema: aihero` and reports that no golden-path schema matched
