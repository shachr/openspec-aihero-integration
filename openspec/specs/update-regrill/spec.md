# update-regrill Specification

## Purpose

Augments `grilling-context.md` and deletes stale `design.md` via `openspec-aihero update-regrill` so `/to-spec` regenerates a fresh `design.md`.

## Requirements

### Requirement: Update re-grill augments grilling context and deletes stale design.md
`openspec-aihero update-regrill` SHALL append a dated update round to `grilling-context.md`, validate mandatory contract rules (rolling back on failure), and delete stale `design.md` so OpenSpec marks `design` as `ready`.

#### Scenario: Updating a change removes stale design.md and re-opens design
- **WHEN** `openspec-aihero update-regrill` runs with a valid delta on a change that has `design.md`
- **THEN** `grilling-context.md` contains the new round, `design.md` is deleted, and `openspec status` reports `design` as `ready`

### Requirement: Ticket updates after re-grill follow frozen, superseded, and numbering rules
`check-tickets` SHALL compare current tickets against git `HEAD`, or against `--base <ref>` when given. It SHALL fail if a done ticket was edited, deleted, or renumbered, if a ticket from the base revision was deleted, if a superseded ticket keeps open boxes or lacks a reason, or if numbering was reused. The schema SHALL tell the agent to ask the user before changing an in-progress ticket.

#### Scenario: Compliant update passes and frozen done ticket edit fails
- **WHEN** tickets are updated after `update-regrill` by rewriting a not-started ticket, superseding an obsolete one, and adding a higher-numbered ticket
- **THEN** `check-tickets` exits 0, and it exits non-zero if a done ticket's content changed

### Requirement: Update re-grill requires committed tickets in git
`openspec-aihero update-regrill` SHALL exit non-zero without changing the change folder when the project is not a git repository or when `openspec/changes/<id>/tickets/` has uncommitted changes.

#### Scenario: Dirty tickets or a non-git directory refuse the update
- **WHEN** `update-regrill` runs on a non-git directory or a change whose tickets have uncommitted changes
- **THEN** it exits non-zero with a message explaining why, and `grilling-context.md` and `design.md` remain unchanged

### Requirement: Ticket checks invoke git without a shell
Ticket and re-grill checks SHALL invoke git with an argument array and `shell: false`.

#### Scenario: Ticket check git call
- **WHEN** check-tickets reads git history
- **THEN** git receives an argument array and no shell is used

### Requirement: Update instructions include delta specs
The aihero schema update path SHALL tell the agent to update the delta specs when requirements change, not only to regenerate design.md and the tickets.

#### Scenario: Update path mentions delta specs
- **WHEN** the aihero schema update instructions are read
- **THEN** they say to update the delta specs under the change specs directory
