# retro Specification

## Purpose

Records retro proposals for aihero changes after verify and reminds archive when retro.md is missing.

## Requirements

### Requirement: Review instructions run retro after verify
The aihero review-gate instructions SHALL say that once verify passes, the agent runs /retro on this change's sessions, reading retro/SKILL.md directly if model invocation is disabled. Findings SHALL be written to openspec/changes/<id>/retro.md from the schema template. Findings SHALL be proposals only, with no harness, AGENTS.md, or skill edits in the feature change. Each finding the user approves SHALL become its own OpenSpec change.

#### Scenario: Agent reads the review gate instruction
- **WHEN** the aihero review-gate instruction is read
- **THEN** it tells the agent to run retro after verify and write proposals to retro.md

### Requirement: Archive reminds when retro.md is missing
Before archiving, archive-promote SHALL remind exactly once, without blocking, when an aihero change has no retro.md. The archive wrapper and the agent path SHALL both use this archive-promote reminder and SHALL NOT print a separate preflight reminder. The check SHALL only test whether the file exists. bugfix and docs-only changes SHALL skip the reminder.

#### Scenario: Missing retro.md on an aihero change
- **WHEN** an aihero change without retro.md is archived
- **THEN** archive prints a reminder and continues

#### Scenario: Wrapper prints the reminder once
- **WHEN** the archive wrapper or the agent runs archive for an aihero change without retro.md
- **THEN** each path prints the reminder once from archive-promote
