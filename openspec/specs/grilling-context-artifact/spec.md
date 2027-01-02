# grilling-context-artifact Specification

## Purpose

Persists the grilling interview in `openspec/changes/<id>/grilling-context.md` and validates that `design.md` is synthesized solely from it.

## Requirements

### Requirement: Grilling context artifact exists and feeds design.md
`openspec-aihero validate-grilling --repo <dir> --change <id> [--check-spec]` SHALL fail when `grilling-context.md` is missing or empty, and with `--check-spec` SHALL fail unless `design.md` exists and references `grilling-context.md`.

#### Scenario: Spec referencing grilling-context.md passes validation
- **WHEN** `grilling-context.md` and `design.md` (referencing `grilling-context.md`) both exist
- **THEN** `openspec-aihero validate-grilling --check-spec` exits 0

#### Scenario: Empty grilling context fails and short non-empty context passes
- **WHEN** grilling-context.md is empty or contains only whitespace
- **THEN** validate-grilling exits non-zero, and when grilling-context.md contains a short non-empty answer it exits 0

### Requirement: Grilling template requires user-confirmed decisions
The grilling-context template SHALL instruct the agent to record decisions explicitly confirmed with the user and to include no unconfirmed assumptions.

#### Scenario: Agent writes grilling context
- **WHEN** the agent uses the grilling-context template
- **THEN** the template instructs the agent to record only decisions explicitly confirmed with the user and no unconfirmed assumptions
