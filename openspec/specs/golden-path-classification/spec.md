# golden-path-classification Specification

## Purpose

Gives agents the available golden-path schemas and mechanical commands to record their classification decisions in .openspec.yaml.

## Requirements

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

### Requirement: Classifier records the agent's decision reason
--reason "<text>" SHALL write the reason to x-classification-reason in .openspec.yaml when switching with --schema or promoting with --promote. An empty reason SHALL be rejected without changing files.

#### Scenario: Record and replace a reason
- **WHEN** the agent switches a change with a reason and later promotes it with another reason
- **THEN** x-classification-reason contains the latest reason, correctly quoted for YAML

### Requirement: Agent classifies the proposal
The aihero proposal instruction SHALL tell the agent to judge the proposal against each golden-path schema's match criteria and disqualifiers, pick the schema, state a one-line reason, and switch via the CLI. When in doubt, the agent SHALL stay on aihero.

#### Scenario: Proposal stage classification instructions
- **WHEN** the aihero proposal instructions are loaded
- **THEN** they describe the agent's judgment, the one-line reason, the CLI switch, and staying on aihero when in doubt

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

### Requirement: Golden-path instructions name disqualifiers
The bugfix specs and tasks instructions SHALL list disqualifiers: a new capability, API, event, or DB migration. The docs-only tasks instruction SHALL list those and any runtime code. Each SHALL tell the agent to stop and run `--promote` when it hits one.

#### Scenario: Agent hits a disqualifier
- **WHEN** a golden-path specs or tasks step finds a disqualifier
- **THEN** the instruction tells the agent to stop and run `openspec-aihero classify-schema --promote <id>`

### Requirement: Golden-path presets check fit before apply
The bugfix and docs-only presets SHALL declare an auto change.apply.before action that runs check-layout and tells the agent to re-read the proposal and delta specs, judge them against the disqualifiers, and state a one-line verdict with a reason. If any disqualifier applies, the agent SHALL stop and run classify-schema --promote <id>.

#### Scenario: Golden-path apply preflight is configured
- **WHEN** lifecycle actions for change.apply.before are read for a bugfix or docs-only change
- **THEN** they list the auto golden-path preflight with check-layout, the agent judgment step, and the schema's disqualifiers

### Requirement: Golden-path artifact instructions require the fit check
The bugfix specs and tasks artifact instructions and the docs-only tasks artifact instructions SHALL tell the agent to re-read the proposal and delta specs, judge them against the disqualifiers, state a one-line verdict with a reason, and stop and run classify-schema --promote <id> if any disqualifier applies.

#### Scenario: Artifact instructions include the fit check
- **WHEN** the bugfix specs or tasks instructions, or the docs-only tasks instructions, are loaded
- **THEN** they include the agentic fit-check instruction

### Requirement: Classification judgment is evaluated separately
The CLI and its tests SHALL cover classification mechanics only. The README SHALL state that judgment quality is covered by future agentic evals.

#### Scenario: README documents agentic classification
- **WHEN** the README section on golden-path classification is read
- **THEN** it describes the mechanical commands and says judgment quality is covered by future agentic evals

### Requirement: Promotion warns that golden-path delta specs must be revisited
classify-schema --promote SHALL say in its output that existing delta specs came from the golden path and must be revisited after grilling. Promotion SHALL record that the change was promoted, and the aihero grilling instruction SHALL say the same when the change was promoted.

#### Scenario: Promote reports delta specs to revisit
- **WHEN** a golden-path change is promoted to aihero
- **THEN** the output says existing delta specs came from the golden path and must be revisited after grilling, and the change metadata records the promotion

### Requirement: Bugfix specs instruction requires a sufficient Purpose for new capabilities
The bugfix specs instruction SHALL state that a new capability's spec needs a ## Purpose of at least 50 characters, which OpenSpec strict validation requires.

#### Scenario: Agent reads the bugfix specs instruction
- **WHEN** the bugfix specs instruction is read
- **THEN** it states the 50-character minimum for a new capability's ## Purpose

### Requirement: Proposal instructions avoid duplicate metadata keys
The docs-only proposal instruction SHALL tell the agent to make sure .openspec.yaml has skip_specs: true, noting that classification normally sets it and that the agent must not add a second copy. The aihero and bugfix proposal instructions SHALL tell agents that optionally skip specs to check for an existing skip_specs key and not duplicate it.

#### Scenario: Agent reads proposal instructions
- **WHEN** the docs-only, bugfix, or aihero proposal instruction is read
- **THEN** it tells the agent to check for an existing skip_specs key instead of adding another copy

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
