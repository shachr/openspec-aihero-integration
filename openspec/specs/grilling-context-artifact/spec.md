# grilling-context-artifact Specification

## Purpose

Persists the grilling interview in `openspec/changes/<id>/grilling-context.md` and validates that `spec.md` is synthesized solely from it.

## Requirements

### Requirement: Grilling context artifact exists and feeds spec.md
`openspec-aihero validate-grilling --repo <dir> --change <id> [--check-spec]` SHALL fail when `grilling-context.md` is missing or empty, and with `--check-spec` SHALL fail unless `spec.md` exists and references `grilling-context.md`.

#### Scenario: Spec referencing grilling-context.md passes validation
- **WHEN** `grilling-context.md` and `spec.md` (referencing `grilling-context.md`) both exist
- **THEN** `openspec-aihero validate-grilling --check-spec` exits 0
