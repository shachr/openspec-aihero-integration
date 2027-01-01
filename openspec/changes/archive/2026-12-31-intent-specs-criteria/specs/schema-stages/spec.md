## ADDED Requirements

### Requirement: Schemas preserve OpenSpec vanilla guidance and detect drift
The `aihero`, `bugfix`, and `docs-only` schemas SHALL copy OpenSpec 2.5.0's vanilla instructions and templates verbatim (adding schema-specific rules below). `schemas/vanilla-source.json` SHALL record the OpenSpec version, source files, and SHA-256 hashes; `npm test` SHALL fail and `openspec-aihero doctor` SHALL emit a warning if the installed vanilla text differs.

#### Scenario: Vanilla copies and hashes match installed OpenSpec
- **WHEN** `npm test` and `openspec-aihero doctor --global` run against OpenSpec 2.5.0
- **THEN** the vanilla copies match verbatim and `vanilla-drift` passes without warning

### Requirement: Design uses AI Hero to-spec template verbatim and ticket coverage is agentic
`schemas/aihero/templates/aihero-spec.md` SHALL match AI Hero's `to-spec` template verbatim without a Source line or `## OpenSpec coverage`. `openspec-aihero check-spec-coverage` SHALL check that `design.md` contains the to-spec headings with at least one user story. Ticket coverage of delta-spec requirements SHALL be an agentic check in the `tickets` instruction, keeping the stock AI Hero ticket template with no `Covers` field.

#### Scenario: Valid design headings pass
- **WHEN** `design.md` has the to-spec headings with at least one user story
- **THEN** `openspec-aihero check-spec-coverage` exits 0

#### Scenario: Missing heading or empty user stories fails
- **WHEN** `design.md` omits a to-spec heading or has no user story
- **THEN** `openspec-aihero check-spec-coverage` exits non-zero

### Requirement: Apply runs stock code-review, OpenSpec verify, and retro
The `aihero` apply instruction and `verify-and-retro` lifecycle action SHALL run stock AI Hero `code-review` (fixing its findings), then `openspec-verify-change` (escalating spec/design issues or a second failure to the user), then `/retro`, without `review-gate`, adversarial-review, or non-binding wording.

#### Scenario: Apply and lifecycle instructions deliver verify and retro flow
- **WHEN** `schemas/aihero/schema.yaml` and `presets/aihero.yaml` are inspected
- **THEN** `code-review`, `openspec-verify-change`, escalation rules, and `/retro` are present and `review-gate` is absent

## REMOVED Requirements

### Requirement: Spec coverage checks design.md against delta requirements
**Reason**: Moved delta-spec requirement coverage from `design.md` to `tickets/*.md`, keeping `design.md` verbatim to AI Hero's `to-spec` template.
**Migration**: After writing tickets, compare every delta-spec requirement against the tickets' `What to build` and acceptance criteria and add or fix tickets for any gap.

### Requirement: Design template includes OpenSpec coverage
**Reason**: `design.md` now uses AI Hero's `to-spec` template verbatim with no `## OpenSpec coverage` section.
**Migration**: Use `schemas/aihero/templates/aihero-spec.md` verbatim from vendor `to-spec`.

### Requirement: Grilling instruction requires confirmed contract sections
**Reason**: Replaced by the Hyrum's Law observable-contracts grilling instruction with `## Session log` only.
**Migration**: Follow `schemas/aihero/schema.yaml` grilling instruction.

### Requirement: Glossary delta template follows delta-spec sections and the AI Hero format
**Reason**: Deleted `schemas/aihero/templates/glossary-delta.md`; the glossary delta skeleton now lives inline in the grilling instruction.
**Migration**: Use the inline glossary delta skeleton in `schemas/aihero/schema.yaml`.

### Requirement: Specs instruction requires a sufficient Purpose for new capabilities
**Reason**: OpenSpec 2.5.0's vanilla specs instruction already states the 50-character Purpose rule verbatim.
**Migration**: Keep the vanilla specs instruction verbatim.

### Requirement: Apply stage covers all contract surfaces
**Reason**: Removed the five fixed contract surfaces and Confirmed Intent in favor of Hyrum's Law grilling and `openspec-verify-change`.
**Migration**: Use `openspec-verify-change` scenario coverage.

### Requirement: AI Hero proposal confirms intent before classification
**Reason**: `aihero` proposal now uses OpenSpec 2.5.0's vanilla proposal template and instruction verbatim, plus golden-path routing and Phase 0 scope check only.
**Migration**: Use the vanilla proposal template.
