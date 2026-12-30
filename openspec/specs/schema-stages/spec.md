# schema-stages Specification

## Purpose

Defines the custom `aihero` OpenSpec schema with ordered stages `proposal → grilling → specs → to-spec → tasks` and `apply` instructions containing all AI Hero overrides.

## Requirements

### Requirement: Custom schema orders proposal, grilling, specs, to-spec, and tasks
The `aihero` schema SHALL define artifacts in dependency order `proposal → grilling → specs → to-spec → tasks` with no separate glossary or ADR stages.

#### Scenario: Schema stages resolve in OpenSpec CLI
- **WHEN** a repository installs the `aihero` schema and runs `openspec status --change <id> --json`
- **THEN** OpenSpec reports the five artifacts in order `proposal`, `grilling`, `specs`, `to-spec`, `tasks` with `applyRequires: ["tasks"]`

### Requirement: Grilling instruction carries all path and format overrides
The `grilling` artifact `instruction` SHALL override AI Hero's default paths and format to write `grilling-context.md`, `glossary-delta.md`, and unnumbered `adrs/*.md` inside `openspec/changes/<id>/` without modifying root docs or upstream AI Hero skills.

#### Scenario: Grilling instruction declares precedence and single-stage outputs
- **WHEN** inspecting `schemas/aihero/schema.yaml`
- **THEN** the `grilling` instruction explicitly takes precedence over conflicting upstream skill steps and specifies `grilling-context.md`, `glossary-delta.md`, and unnumbered `adrs/*.md`

### Requirement: Apply instruction invokes /implement-spec with draft-PR-only override
The `apply.instruction` SHALL instruct the agent to read and follow `implement-spec/SKILL.md` while strictly forbidding opening a regular PR and forbidding marking a draft PR ready for review (overriding step 8).

#### Scenario: Apply instruction enforces draft-PR-only guard
- **WHEN** inspecting `schemas/aihero/schema.yaml`
- **THEN** `apply.instruction` references `implement-spec`, forbids non-draft PRs, and explicitly overrides step 8 so draft PRs are never marked ready
