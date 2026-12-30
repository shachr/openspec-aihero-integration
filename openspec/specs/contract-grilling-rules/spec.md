# contract-grilling-rules Specification

## Purpose

Requires explicit user-confirmed answers for API shape/SLA, event shape, and DB schema + rollout/migration in `grilling-context.md`.

## Requirements

### Requirement: Mandatory contract sections cannot be omitted or assumed
`openspec-aihero validate-grilling` SHALL exit non-zero when any of `API Shape & SLA`, `Event Shape`, or `DB Schema & Rollout/Migration` is missing, empty, or contains assumption/TBD markers.

#### Scenario: Assumed API shape fails validate-grilling
- **WHEN** `grilling-context.md` contains "assumed" or "TBD" in `API Shape & SLA`
- **THEN** `openspec-aihero validate-grilling` exits non-zero rejecting the assumption

### Requirement: TODO and TBD placeholders are case-sensitive
`openspec-aihero validate-grilling` SHALL reject the uppercase placeholders `TODO` and `TBD`, and shall reject "assumed" regardless of case. Lowercase domain words such as "todo" and "todos" in answered contract sections SHALL pass.

#### Scenario: Answered todo-domain contract passes
- **WHEN** every contract section is answered and mentions a todo or todos
- **THEN** `openspec-aihero validate-grilling` exits 0, while the same section containing `TODO` or `TBD` exits non-zero
