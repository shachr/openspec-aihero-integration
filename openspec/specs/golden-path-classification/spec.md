# golden-path-classification Specification

## Purpose

Classifies proposals against golden-path schema `description` fields and switches `.openspec.yaml` when exactly one matches.

## Requirements

### Requirement: Classifier switches preset in .openspec.yaml on single golden-path match
`openspec-aihero classify-schema` SHALL switch `.openspec.yaml` to `docs-only` or `bugfix` when exactly one golden-path schema matches and keep `aihero` otherwise, and OpenSpec SHALL resolve the switched preset cleanly.

#### Scenario: Docs-only proposal switches to docs-only preset
- **WHEN** a proposal only updates README documentation
- **THEN** `openspec-aihero classify-schema` switches `.openspec.yaml` to `preset: docs-only` and `openspec status` reports `schemaName: "docs-only"`

### Requirement: Promote returns a golden-path change to aihero
`openspec-aihero classify-schema --promote <id>` SHALL switch a bugfix or docs-only change back to `aihero`, keep proposal.md, and drop the golden-path tasks.md. It SHALL refuse without changing files if any task or ticket is ticked.

#### Scenario: Promote before apply
- **WHEN** `--promote` runs on a bugfix change whose tasks are not ticked
- **THEN** the change uses `aihero`, proposal.md remains, and tasks.md is removed

#### Scenario: Promote after apply started
- **WHEN** `--promote` runs after a task or ticket is ticked
- **THEN** the command exits non-zero and leaves the change unchanged

### Requirement: Golden-path instructions name disqualifiers
The bugfix specs and tasks instructions SHALL list disqualifiers: a new capability, API, event, or DB migration. The docs-only tasks instruction SHALL list those and any runtime code. Each SHALL tell the agent to stop and run `--promote` when it hits one.

#### Scenario: Agent hits a disqualifier
- **WHEN** a golden-path specs or tasks step finds a disqualifier
- **THEN** the instruction tells the agent to stop and run `openspec-aihero classify-schema --promote <id>`

### Requirement: Golden-path fit check blocks strong mismatches
`openspec-aihero classify-schema --check-fit --change <id>` SHALL exit non-zero with a message to run `--promote` when a bugfix or docs-only change lists a new capability under New Capabilities in proposal.md, or its delta specs mention a migration or a new API or endpoint. It SHALL skip changes that use `aihero`.

#### Scenario: New capability on a bugfix change
- **WHEN** a bugfix proposal lists a new capability
- **THEN** the fit check exits non-zero and tells the agent to run `--promote`
