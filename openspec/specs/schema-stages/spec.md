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

### Requirement: Spec coverage checks design.md against delta requirements
The design instruction SHALL require `design.md` to end with `## OpenSpec coverage`, listing each delta requirement by its exact name and referencing requirements by name. It SHALL tell the agent to run `openspec-aihero check-spec-coverage` after writing `design.md` and before tickets. For aihero changes, the command SHALL fail if an ADDED, MODIFIED, or RENAMED-to requirement is missing from that section or the section names an unknown requirement. REMOVED requirements are ignored.

#### Scenario: Missing or unknown coverage fails
- **WHEN** `design.md` omits a delta requirement or lists a name that is not in the delta specs
- **THEN** `openspec-aihero check-spec-coverage` exits non-zero

#### Scenario: Complete coverage passes and golden-path changes are skipped
- **WHEN** the coverage section lists every required name, or the change uses bugfix or docs-only
- **THEN** the command exits zero

### Requirement: Design template includes OpenSpec coverage
The aihero `design.md` template SHALL end with an `## OpenSpec coverage` section for listing delta-spec requirements by their exact `### Requirement:` names.

#### Scenario: Template ends with coverage section
- **WHEN** the aihero design template is read
- **THEN** its last section is `## OpenSpec coverage`

### Requirement: Grilling instruction requires confirmed contract sections
The aihero grilling instruction SHALL tell the agent that each contract section must be explicitly confirmed with the user or marked N/A — confirmed with user: <reason>, with no unconfirmed assumptions. It SHALL add five contract surfaces to the stock grilling rounds, ask about touched surfaces, group untouched surfaces into one first-round confirmation, record existing facts, and reuse the confirmed intent from proposal.md.

#### Scenario: Agent receives grilling instructions
- **WHEN** OpenSpec returns the grilling instruction for an aihero change
- **THEN** the instruction requires explicit user confirmation or a user-confirmed N/A for each contract section and forbids unconfirmed assumptions

#### Scenario: Agent receives efficient contract coverage instructions
- **WHEN** OpenSpec returns the grilling instruction for an aihero change
- **THEN** the instruction describes five contract surfaces, the grouped N/A question, lookup of existing facts, and the reuse of Confirmed Intent from proposal.md

### Requirement: Glossary delta template follows delta-spec sections and the AI Hero format
The aihero templates SHALL include glossary-delta.md with ADDED, MODIFIED, REMOVED, and RENAMED Terms sections in the AI Hero glossary format. ADDED terms SHALL sit directly under ## ADDED Terms, or under a ### <Subheading> there, with no Group: line. The template SHALL say an ungrouped ADDED term goes under ## Language, before the first subheading. The grilling instruction SHALL point to the template and format, and leave membership and post-rename cross-references to the agent.

#### Scenario: Agent reads the glossary delta template and grilling instruction
- **WHEN** the glossary-delta.md template and the aihero grilling instruction are read
- **THEN** the template contains the four Terms sections and the ### <Subheading> guidance, and does not mention a Group: line, and the grilling instruction names the template, the AI Hero glossary format, and the agent judgments

### Requirement: Specs instruction requires a sufficient Purpose for new capabilities
The aihero specs instruction SHALL state that a new capability's spec needs a ## Purpose of at least 50 characters, which OpenSpec strict validation requires.

#### Scenario: Agent reads the specs instruction
- **WHEN** OpenSpec returns the specs instruction for an aihero change
- **THEN** the instruction states the 50-character minimum for a new capability's ## Purpose

### Requirement: Apply stage covers all contract surfaces
The aihero apply instructions SHALL tell the reviewing agent to judge API / Interface Shape & SLA, Event Shape, DB Schema & Rollout/Migration, Behavior Contract, Observability Contract, and Confirmed Intent in proposal.md.

#### Scenario: Agent applies an aihero change
- **WHEN** OpenSpec returns the apply instructions for an aihero change
- **THEN** the review instructions name all five contract surfaces and Confirmed Intent

### Requirement: AI Hero proposal confirms intent before classification
Before writing proposal.md, the aihero proposal instruction SHALL direct the agent to interview the user briefly only if the ask is underspecified, and in all cases to record an explicitly confirmed restatement of intent under ## Confirmed Intent before classification and the scope check. The aihero proposal template SHALL include this section. Bugfix and docs-only SHALL require neither the interview nor the restatement.

#### Scenario: Underspecified ask needs a short interview
- **WHEN** the agent judges that the ask lacks its user, why now, success criteria, or binding constraint
- **THEN** the short interview starts with a one-line hypothesis and confidence number, attaches guesses to questions, and stops when the agent can predict the user answers

#### Scenario: Clear ask skips the interview
- **WHEN** the agent judges that the ask is clear
- **THEN** the proposal instructions skip the interview and restate Outcome, User, Why now, Success, Constraint, and mandatory Out of scope, requiring an explicit yes

#### Scenario: Golden-path change
- **WHEN** the change uses bugfix or docs-only
- **THEN** its schema requires neither the initial interview nor the restatement of intent
