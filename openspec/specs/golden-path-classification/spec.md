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

### Requirement: Golden-path presets check fit before apply
The bugfix and docs-only presets SHALL declare an auto change.apply.before action that runs check-layout and classify-schema --check-fit. When the fit check fails, the instructions SHALL block apply and tell the agent to run classify-schema --promote. The review gate and archive SHALL NOT run the fit check.

#### Scenario: Golden-path apply preflight is configured
- **WHEN** lifecycle actions for change.apply.before are read for a bugfix or docs-only change
- **THEN** they list the auto golden-path preflight with check-layout and the fit check, and say to stop and run --promote when the fit check fails

### Requirement: Golden-path artifact instructions require the fit check
The bugfix specs and tasks artifact instructions and the docs-only tasks artifact instructions SHALL say: run classify-schema --check-fit; if it fails, stop and run --promote. The bugfix disqualifiers SHALL include needing non-trivial design decisions (alternatives, architecture).

#### Scenario: Artifact instructions include the fit check
- **WHEN** the bugfix specs or tasks instructions, or the docs-only tasks instructions, are loaded
- **THEN** they include the fit-check instruction, and the bugfix disqualifiers mention non-trivial design decisions

### Requirement: Promotion warns that golden-path delta specs must be revisited
classify-schema --promote SHALL say in its output that existing delta specs came from the golden path and must be revisited after grilling. Promotion SHALL record that the change was promoted, and the aihero grilling instruction SHALL say the same when the change was promoted.

#### Scenario: Promote reports delta specs to revisit
- **WHEN** a golden-path change is promoted to aihero
- **THEN** the output says existing delta specs came from the golden path and must be revisited after grilling, and the change metadata records the promotion
