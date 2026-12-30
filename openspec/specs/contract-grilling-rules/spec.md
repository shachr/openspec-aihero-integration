# contract-grilling-rules Specification

## Purpose

Ensures grilling explicitly asks and records user-confirmed answers for API shape/SLA, event shape, and DB schema + rollout/migration without allowing assumptions.

## Requirements

### Requirement: Mandatory contract sections in grilling-context.md
The grilling validator SHALL require `grilling-context.md` to contain non-empty sections for `API Shape & SLA`, `Event Shape`, and `DB Schema & Rollout/Migration`.

#### Scenario: Missing DB schema and rollout section fails
- **WHEN** `grilling-context.md` omits the `DB Schema & Rollout/Migration` section
- **THEN** `validate-grilling.mjs` exits non-zero naming the missing section

### Requirement: Assumptions and TBD placeholders are rejected
The grilling validator SHALL fail if any mandatory contract section contains assumption or placeholder markers (`TBD`, `TODO`, `assumed`, `assuming`, `to be decided`, `unanswered`, `left to implementation`).

#### Scenario: Assumed API shape fails validation
- **WHEN** the `API Shape & SLA` section states "assumed REST JSON" or "TBD"
- **THEN** `validate-grilling.mjs` exits non-zero rejecting the assumption

#### Scenario: Explicitly answered or confirmed N/A contracts pass
- **WHEN** all three mandatory contract sections contain explicit answers or "N/A — confirmed with user: <reason>"
- **THEN** `validate-grilling.mjs` exits 0
