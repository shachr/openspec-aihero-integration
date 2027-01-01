# contract-grilling-rules Specification

## Purpose

Requires explicit user-confirmed answers for API shape/SLA, event shape, and DB schema + rollout/migration in grilling-context.md.

## Requirements

### Requirement: TODO and TBD placeholders are case-sensitive
openspec-aihero validate-grilling SHALL reject the uppercase placeholders TODO and TBD. Lowercase domain words such as todo, todos, and tbd in answered contract sections SHALL pass.

#### Scenario: Answered todo-domain contract passes
- **WHEN** every contract section is answered and mentions a todo or todos
- **THEN** openspec-aihero validate-grilling exits 0, while the same section containing TODO or TBD exits non-zero

### Requirement: Grilling context validates Session log, placeholders, glossary delta, and ADRs
`openspec-aihero validate-grilling` SHALL fail when `grilling-context.md` is missing, empty, lacks a non-empty `## Session log` section, contains case-sensitive `TBD` or `TODO`, has an invalid `glossary-delta.md`, or has a numerically prefixed file under `adrs/`. It SHALL NOT enforce fixed contract headings or proposal Confirmed Intent.

#### Scenario: Missing or empty Session log fails
- **WHEN** `grilling-context.md` lacks `## Session log` or its body is empty
- **THEN** `openspec-aihero validate-grilling` exits non-zero

#### Scenario: Valid Session log with optional glossary and unnumbered ADRs passes
- **WHEN** `grilling-context.md` has a non-empty `## Session log` without `TBD` or `TODO`, and any glossary delta and ADRs are structurally valid
- **THEN** `openspec-aihero validate-grilling` exits 0
