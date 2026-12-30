# grilling-context-artifact Specification

## Purpose

Persists the grilling interview in `openspec/changes/<id>/grilling-context.md` and requires `spec.md` to be synthesized solely from it.

## Requirements

### Requirement: Grilling context artifact exists in the change folder
The validator SHALL require `openspec/changes/<id>/grilling-context.md` to exist and be non-empty before `/to-spec` runs.

#### Scenario: Missing grilling context fails validation
- **WHEN** `openspec/changes/<id>/grilling-context.md` is absent
- **THEN** `validate-grilling.mjs` exits non-zero reporting the missing artifact

### Requirement: Spec declares grilling-context.md as its sole input
When `--check-spec` is enabled, the validator SHALL require `openspec/changes/<id>/spec.md` to exist and explicitly reference `grilling-context.md`.

#### Scenario: Spec referencing grilling-context.md passes
- **WHEN** both `grilling-context.md` and `spec.md` (referencing `grilling-context.md`) exist
- **THEN** `validate-grilling.mjs --check-spec` exits 0
