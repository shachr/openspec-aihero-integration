## ADDED Requirements

### Requirement: Grilling context validates Session log, placeholders, glossary delta, and ADRs
`openspec-aihero validate-grilling` SHALL fail when `grilling-context.md` is missing, empty, lacks a non-empty `## Session log` section, contains case-sensitive `TBD` or `TODO`, has an invalid `glossary-delta.md`, or has a numerically prefixed file under `adrs/`. It SHALL NOT enforce fixed contract headings or proposal Confirmed Intent.

#### Scenario: Missing or empty Session log fails
- **WHEN** `grilling-context.md` lacks `## Session log` or its body is empty
- **THEN** `openspec-aihero validate-grilling` exits non-zero

#### Scenario: Valid Session log with optional glossary and unnumbered ADRs passes
- **WHEN** `grilling-context.md` has a non-empty `## Session log` without `TBD` or `TODO`, and any glossary delta and ADRs are structurally valid
- **THEN** `openspec-aihero validate-grilling` exits 0

## REMOVED Requirements

### Requirement: Mandatory contract sections cannot be omitted or assumed
**Reason**: Replaced by Hyrum's Law observable-contracts grilling with `## Session log` only.
**Migration**: Record rounds verbatim under `## Session log` in `grilling-context.md`.

### Requirement: Grilling agent confirms each contract section
**Reason**: Replaced by the Hyrum's Law observable-contracts grilling instruction.
**Migration**: Follow the grilling instruction in `schemas/aihero/schema.yaml`.

### Requirement: AI Hero proposal contains confirmed intent
**Reason**: `aihero` proposal now uses OpenSpec 2.5.0's vanilla proposal template and instruction verbatim without Confirmed Intent.
**Migration**: Use the vanilla proposal template; `src/check-proposal-intent.mjs` is removed.
