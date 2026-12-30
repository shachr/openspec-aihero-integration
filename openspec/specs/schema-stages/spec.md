# schema-stages Specification

## Purpose

Delivers the custom `aihero` schema via `presets/aihero.yaml` with ordered stages `proposal → grilling → specs → to-spec → tickets` and self-contained AI Hero overrides.

## Requirements

### Requirement: Preset resolves five ordered stages and enriched AI Hero overrides
When a target repository links `presets/aihero.yaml`, OpenSpec SHALL resolve `schema: aihero` with artifacts `proposal → grilling → specs → to-spec → tickets`, `applyRequires: ["tickets"]`, single-stage grilling overrides, and `apply` draft-PR-only override.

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
