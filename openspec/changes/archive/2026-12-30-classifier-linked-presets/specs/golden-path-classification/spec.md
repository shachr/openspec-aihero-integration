# Spec Delta

## MODIFIED Requirements

### Requirement: Classifier switches to the schema chosen by the agent
classify-schema --change <id> --schema <name> SHALL switch .openspec.yaml to the named schema, and OpenSpec SHALL resolve the switched preset cleanly. It SHALL fail without changes for an unknown schema, a schema not listed in use, or a missing proposal, and SHALL name the available presets when the requested schema is unavailable.

#### Scenario: Agent switches a change
- **WHEN** the agent runs classify-schema with --schema docs-only or --schema bugfix for a change
- **THEN** .openspec.yaml records that preset and openspec status reports the same schema name

#### Scenario: Unknown schema
- **WHEN** the agent requests an unknown schema
- **THEN** the command exits non-zero and leaves the change unchanged

#### Scenario: Schema is not enabled
- **WHEN** the repository links aihero and bugfix and the agent requests --schema docs-only
- **THEN** the command exits non-zero, names aihero and bugfix, and leaves the change unchanged

### Requirement: Promote returns a golden-path change to aihero
`openspec-aihero classify-schema --promote <id>` SHALL switch a bugfix or docs-only change back to `aihero`, keep proposal.md, and drop the golden-path tasks.md. It SHALL refuse without changing files if any task or ticket is ticked.

#### Scenario: Promote before apply
- **WHEN** `--promote` runs on a bugfix change whose tasks are not ticked
- **THEN** the change uses `aihero`, proposal.md remains, and tasks.md is removed

#### Scenario: Promote after apply started
- **WHEN** `--promote` runs after a task or ticket is ticked
- **THEN** the command exits non-zero and leaves the change unchanged

#### Scenario: Promotion requires linked golden-path and aihero presets
- **WHEN** the current change uses a preset that is not a linked golden-path preset, or aihero is not linked
- **THEN** promote refuses without changing files

## ADDED Requirements

### Requirement: Classification reads only linked presets
classify-schema listing, switching, and promotion SHALL use only the presets linked in the repository's OpenSpec config and listed in their use lists. Schema descriptions SHALL come from the collection OpenSpec resolves: its cache of the pinned repo and sha, or the linked path. The classifier SHALL NOT fall back to bundled schemas.

#### Scenario: Subset of presets
- **WHEN** the repository links a collection containing aihero, bugfix, and docs-only, with use listing only aihero and bugfix
- **THEN** classify-schema lists only bugfix as a golden-path schema

#### Scenario: Pinned collection differs from bundled schemas
- **WHEN** the repository pins a commit whose bugfix description differs from the bundled copy
- **THEN** classify-schema shows the description from the pinned commit

### Requirement: Unresolved classification presets fail clearly
If the repository links no presets, or a linked preset collection cannot be resolved, classify-schema SHALL fail with a message explaining the problem and a Fix: line, without changing the change.

#### Scenario: No linked presets
- **WHEN** classify-schema runs in a repository with no linked presets
- **THEN** it exits non-zero and its Fix: line tells the user to run openspec-aihero setup

#### Scenario: Linked collection cannot be resolved
- **WHEN** classify-schema runs and a linked collection cannot be resolved
- **THEN** it exits non-zero, reports the resolution error, and prints a Fix: line

### Requirement: Classifier lists linked golden-path schemas from their descriptions
classify-schema SHALL list the available golden-path schemas with their "match when" criteria and disqualifiers, read from the schema description fields. Listing SHALL NOT change any files, and the CLI SHALL NOT classify proposal text by keyword or phrase matching.

#### Scenario: List available golden-path schemas
- **WHEN** the user runs openspec-aihero classify-schema
- **THEN** it lists the golden-path schemas with their match criteria and disqualifiers and leaves changes unchanged

#### Scenario: Linked custom golden-path schema
- **WHEN** a linked preset collection defines a golden-path schema with match criteria and disqualifiers, and the repository lists that preset in use
- **THEN** the listing includes that schema and those criteria

#### Scenario: Repo-local schema override
- **WHEN** the repository has a schema under openspec/schemas/ that differs from a linked preset or is not a linked preset
- **THEN** the classifier ignores the repo-local schema

## REMOVED Requirements

### Requirement: Classifier lists golden-path schemas from their descriptions
**Reason**: The classifier no longer reads bundled or repo-local schemas.
**Migration**: Link the preset collection in openspec/config.yaml and use the linked golden-path listing.
