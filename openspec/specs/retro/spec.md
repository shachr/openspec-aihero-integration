# retro Specification

## Purpose

Records retro proposals for aihero changes after verify and reminds archive when retro.md is missing.

## Requirements

### Requirement: Review instructions run retro after verify
The aihero apply instruction and `verify-and-retro` lifecycle action SHALL say that once verify passes, the agent runs /retro on the current session, reading retro/SKILL.md directly if model invocation is disabled. Findings SHALL be written to openspec/changes/<id>/retro.md from the schema template. Findings SHALL be proposals only, with no harness, AGENTS.md, or skill edits in the feature change. Each finding the user approves SHALL become its own OpenSpec change.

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
The aihero instructions and retro.md template SHALL say that retro.md starts with a short Sources read: line listing what the agent actually read. Each finding SHALL have a category from the retro skill, a severity, evidence from the session, and a proposed change, ordered by severity. Only applicable categories SHALL be listed. If nothing qualifies, the agent SHALL write a single "No findings: <reason>" line. These contents SHALL remain agent judgment.

#### Scenario: Agent writes retro findings
- **WHEN** the agent writes retro.md from the schema template
- **THEN** the template directs it to record sources first and to write ordered findings or a single No findings line

#### Scenario: Finding remains a proposal
- **WHEN** the agent records a finding
- **THEN** the instructions say findings are proposals only and each approved finding becomes its own OpenSpec change

### Requirement: Retro reads writing-for-agents directly when unavailable
The aihero apply instruction and `verify-and-retro` lifecycle action SHALL tell the agent to read writing-for-agents/SKILL.md directly when the writing-for-agents skill, called by step 1 of retro, cannot be invoked.

#### Scenario: writing-for-agents cannot be invoked
- **WHEN** the agent runs retro and cannot invoke writing-for-agents
- **THEN** the instruction tells the agent to read writing-for-agents/SKILL.md directly

### Requirement: Deferred work is documented for future agents
The repository SHALL contain docs/todo.md listing deferred features and owner follow-ups, and README.md SHALL link to it. Each item SHALL have its own section describing what it is, current behavior, problem or risk, reason for deferral, intended approach and constraints, and references.

#### Scenario: Agent opens the deferred work list
- **WHEN** an agent follows the deferred-work link in README.md
- **THEN** it reaches docs/todo.md and finds each deferred item in a consistently structured section
