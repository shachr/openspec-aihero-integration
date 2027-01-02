# retro Specification

## Purpose

Records retro proposals for aihero changes after verify and reminds archive when retro.md is missing.

## Requirements

### Requirement: Review instructions run retro after verify
The aihero apply instruction and `verify-and-retro` lifecycle action SHALL say that once verify passes, the agent runs /retro on the current session, reading retro/SKILL.md directly if model invocation is disabled. Findings SHALL be written to openspec/changes/<id>/retro.md using the inline skeleton. Findings SHALL be proposals only, with no harness, AGENTS.md, or skill edits in the feature change. Each finding the user approves SHALL become its own OpenSpec change.

#### Scenario: Agent reads the review gate instruction
- **WHEN** the aihero apply instruction or verify-and-retro lifecycle action is read
- **THEN** it tells the agent to run retro after verify and write proposals to retro.md

### Requirement: Archive reminds when retro.md is missing
Before archiving, archive-promote SHALL remind exactly once, without blocking, when an aihero change has no retro.md. The archive wrapper and the agent path SHALL both use this archive-promote reminder and SHALL NOT print a separate preflight reminder. The check SHALL only test whether the file exists. bugfix and docs-only changes SHALL skip the reminder.

#### Scenario: Missing retro.md on an aihero change
- **WHEN** an aihero change without retro.md is archived
- **THEN** archive prints a reminder and continues

#### Scenario: Wrapper prints the reminder once
- **WHEN** the archive wrapper or the agent runs archive for an aihero change without retro.md
- **THEN** each path prints the reminder once from archive-promote

### Requirement: Retro template records sources and findings
The aihero instructions SHALL say that retro.md starts with a short Sources read: line listing what the agent actually read. Each finding SHALL have a category from the retro skill, a severity, evidence from the session, and a proposed change, ordered by severity. Only applicable categories SHALL be listed. If nothing qualifies, the agent SHALL write a single "No findings: <reason>" line. These contents SHALL remain agent judgment.

#### Scenario: Agent writes retro findings
- **WHEN** the agent writes retro.md using either aihero retro instruction
- **THEN** the instruction directs it to record sources first and to write ordered findings or a single No findings line

#### Scenario: Finding remains a proposal
- **WHEN** the agent records a finding
- **THEN** the instructions say findings are proposals only and each approved finding becomes its own OpenSpec change

#### Scenario: Nothing qualifies for a retro finding
- **WHEN** the agent writes retro.md and finds no issues
- **THEN** the instructions tell it to write a single "No findings: <reason>" line instead of findings

### Requirement: Retro reads writing-for-agents directly when unavailable
The aihero apply instruction and `verify-and-retro` lifecycle action SHALL tell the agent to read writing-for-agents/SKILL.md directly when the writing-for-agents skill, called by step 1 of retro, cannot be invoked.

#### Scenario: writing-for-agents cannot be invoked
- **WHEN** the agent runs retro and cannot invoke writing-for-agents
- **THEN** the instruction tells the agent to read writing-for-agents/SKILL.md directly

### Requirement: Deferred work is documented for future agents
Deferred features and owner follow-ups for this repository SHALL be recorded as separate self-contained GitHub issues in `shachr/openspec-aihero-integration`, labeled `backlog`. Each issue SHALL describe what it is, current behavior, problem or risk, reason for deferral, intended approach and constraints, and references, using the sections "What it is", "Current behavior", "Problem or risk", "Why it was deferred", "Intended approach and constraints", and "References".

#### Scenario: Agent defers a code follow-up
- **WHEN** an agent defers a code or design follow-up whose intended approach is already defined
- **THEN** it opens one GitHub issue in `shachr/openspec-aihero-integration` labeled `backlog` and `code`, containing all six sections: "What it is", "Current behavior", "Problem or risk", "Why it was deferred", "Intended approach and constraints", and "References"
- **AND** it does not add the item to `docs/todo.md`

#### Scenario: Agent opens the deferred work list
- **WHEN** an agent follows the deferred-work links in `README.md`
- **THEN** one link leads directly to https://github.com/shachr/openspec-aihero-integration/issues?q=label%3Abacklog and the other leads to `docs/todo.md`, which links to the same filtered list

### Requirement: Backlog issues carry category and decision labels
Each new backlog issue SHALL also be labeled `code` for a code or design follow-up or `owner` for a repository owner follow-up. It SHALL additionally be labeled `deferred-decision` when its approach still needs an owner decision.

#### Scenario: Code follow-up with a defined approach
- **WHEN** an agent records a code or design follow-up whose intended approach is already defined
- **THEN** the issue is labeled `backlog` and `code`, without `deferred-decision`

#### Scenario: Agent records an owner follow-up
- **WHEN** an agent records a non-code follow-up, such as tagging a release after the stack is merged
- **THEN** it opens a GitHub issue labeled `backlog` and `owner`

#### Scenario: Deferred item needs an owner decision
- **WHEN** an agent defers deciding how `setup` and `doctor` behave when a refused refresh leaves a required OpenSpec skill missing
- **THEN** it opens a GitHub issue labeled `backlog`, `code`, and `deferred-decision`, and describes the open decision under "Intended approach and constraints"

### Requirement: Deferred work document points to backlog issues
The repository SHALL retain `docs/todo.md` as a pointer to its GitHub Issues filtered by `backlog`, documenting labels and issue-writing guidance, and SHALL NOT add new deferred items to that file. `README.md` SHALL link to both the filtered issues and `docs/todo.md`.

#### Scenario: docs/todo.md remains a pointer
- **WHEN** an agent or an existing link opens `docs/todo.md`
- **THEN** the file still exists and points to the backlog issues, explains `backlog`, `code`, `owner`, and `deferred-decision`, and describes how to write the six sections, without listing the deferred items themselves

### Requirement: Backlog issue lifecycle is separate from change tickets
When a backlog item is picked up, its GitHub issue SHALL be updated, and the issue SHALL be closed when the work is done or no longer needed. Tickets inside an OpenSpec change SHALL continue to use the local markdown tracker.

#### Scenario: Agent picks up and completes a deferred item
- **WHEN** an agent picks up a backlog issue and later completes the work
- **THEN** it updates that issue when picking it up and closes the issue when the work is done

#### Scenario: Agent creates a ticket inside a change
- **WHEN** an agent splits an OpenSpec change into implementation tickets
- **THEN** it writes those tickets as local markdown under `openspec/changes/<id>/tickets/`, independently of the repository's GitHub backlog

### Requirement: Retro instructions include the skeleton inline
The aihero apply instruction and `verify-and-retro` lifecycle action SHALL each contain exactly one identical inline retro skeleton and SHALL NOT direct the agent to a separate schema template. The skeleton SHALL start with Sources read:, followed by ## Findings and ### Finding 1 with Category, Severity, Evidence, and Proposed change fields.

#### Scenario: Remote preset delivers the retro skeleton
- **WHEN** the agent reads apply instructions or verify-and-retro actions from a remote sha-pinned aihero preset
- **THEN** each of those instructions contains the complete retro skeleton exactly once
- **AND** neither refers to "the schema template retro.md"
