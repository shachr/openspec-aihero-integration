# Spec Delta

## MODIFIED Requirements

### Requirement: Doctor checks required OpenSpec workflows
Doctor SHALL fail if Claude Code or Cursor lacks propose, apply, update, archive, or verify as an OpenSpec skill or legacy command, and print the additive workflow fix. Missing explore or sync SHALL warn. doctor --global SHALL check machine-global locations only.

#### Scenario: Required workflow missing
- **WHEN** doctor runs and either Claude Code or Cursor cannot find a required OpenSpec workflow
- **THEN** doctor exits non-zero, names the workflow and tool, and prints the fix commands

#### Scenario: Optional workflow missing
- **WHEN** the required workflows are available but `explore` or `sync` is missing
- **THEN** doctor reports a warning and does not fail because of it

#### Scenario: Global doctor checks machine-global skills
- **WHEN** `openspec-aihero doctor --global` runs
- **THEN** it checks the OpenSpec workflows in machine-global locations and skips repository checks

## ADDED Requirements

### Requirement: Doctor workflow fix preserves enabled workflows
Doctor SHALL print a workflow fix containing the currently enabled workflows in their existing order, followed only by the missing required workflows. If doctor cannot read the current list, it SHALL say so and point to openspec-aihero setup without printing a workflow list.

#### Scenario: Custom workflows are preserved
- **WHEN** doctor or doctor --global finds missing workflow skills and a custom profile enables additional workflows
- **THEN** the printed fix contains the current workflows in their existing order followed only by the missing required workflows

#### Scenario: Current workflows cannot be read
- **WHEN** doctor cannot read the current OpenSpec workflow settings
- **THEN** the fix says the current workflows could not be read and points to openspec-aihero setup
