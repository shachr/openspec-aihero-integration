# schema-stages Specification

## Purpose

Delivers the custom `aihero` schema via `presets/aihero.yaml` with ordered stages `proposal → grilling → specs → design → tickets` and self-contained AI Hero overrides.

## Requirements

### Requirement: Preset resolves five ordered stages and enriched AI Hero overrides
When a target repository links `presets/aihero.yaml`, OpenSpec SHALL resolve `schema: aihero` with artifacts `proposal → grilling → specs → design → tickets`, `applyRequires: ["tickets"]`, single-stage grilling overrides, and `apply` draft-PR-only override.

#### Scenario: Linked preset delivers stages and draft-PR-only apply instruction
- **WHEN** a target repo links `presets/aihero.yaml` and queries `openspec status` and `openspec instructions apply`
- **THEN** OpenSpec reports the five ordered stages and delivers the `implement-spec` draft-PR-only and step-8 override

### Requirement: Ticket files are tracked directly without tasks.md
The `aihero` schema SHALL define a `tickets` artifact with `generates: tickets/*.md` and `apply.tracks: tickets/*.md`, so OpenSpec sums acceptance-criteria checkboxes across the AI Hero ticket files. The tickets instruction SHALL follow `/to-tickets` but write `openspec/changes/<id>/tickets/NN-<slug>.md` in AI Hero's local ticket format, with no `tasks.md`. The apply instruction SHALL state that ticking a ticket's acceptance boxes and setting `Status: done` closes it.

#### Scenario: Progress and archive follow the ticket files
- **WHEN** a linked target repo has ticket files with open acceptance boxes
- **THEN** `openspec instructions apply --json` reports progress summed across `tickets/*.md`, `openspec archive` without `--yes` refuses, and archive succeeds once every ticket box is ticked

### Requirement: Apply instruction requires a passing layout audit
The `aihero` schema apply instruction SHALL state that `openspec-aihero check-layout --repo . --change <id>` MUST pass before invoking `/implement-spec`.

#### Scenario: Apply instructions mention the layout audit
- **WHEN** `openspec instructions apply` is queried for an aihero change
- **THEN** the instruction says check-layout must pass before `/implement-spec`

### Requirement: AI Hero spec is the design artifact
The `aihero` schema SHALL use artifact id `design` and generate `openspec/changes/<id>/design.md` for the file AI Hero calls the spec. The design instruction SHALL tell `/to-spec` to write that path.

#### Scenario: Status reports the design stage
- **WHEN** a linked target repo creates an aihero change and queries `openspec status`
- **THEN** the stage after `specs` is `design`, which generates `design.md`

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
