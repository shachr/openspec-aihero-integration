# change-set-support Specification

## Purpose

Decomposes oversized proposals into linked change sets using `x-change-set` and auto-archives them when all members are archived.

## Requirements

### Requirement: Change-set creation links child changes and auto-archives on final member archive
`openspec-aihero changeset create` SHALL create `openspec/changesets/<slug>/`, set `x-change-set: <slug>` on child changes, and remove the replaced change; `openspec-aihero changeset check-archive` (wired to `change.archive.completed`) SHALL move the change set to `openspec/changesets/archive/<slug>` once all member changes are archived.

#### Scenario: Change set archives only after all member changes are archived
- **WHEN** every member change in a change set is archived via `openspec archive --yes`
- **THEN** `openspec-aihero changeset check-archive` moves `openspec/changesets/<slug>` to `openspec/changesets/archive/<slug>`

### Requirement: Change-set location is its only state
A change set SHALL store no status or state field in its `README.md` or `changeset.json`. The change set is active while it is under `openspec/changesets/<slug>` and archived once moved to `openspec/changesets/archive/<slug>`.

#### Scenario: Archiving moves the change set without changing its contents
- **WHEN** a change set is created and later archived
- **THEN** its directory has moved to `openspec/changesets/archive/<slug>` and its `README.md` and `changeset.json` contain no status

### Requirement: Terminal archive completes change-set archiving
After `openspec archive` succeeds, `openspec-aihero archive` SHALL run the AI Hero change's archive.completed action `changeset check-archive`. If OpenSpec archive fails, the command SHALL not run that action; if the completed action fails, the command SHALL exit non-zero.

#### Scenario: Last member is archived from the terminal
- **WHEN** the last active member of a change set is archived with `openspec-aihero archive --change <id> --yes`
- **THEN** the change and its change set are both archived

#### Scenario: OpenSpec archive fails
- **WHEN** `openspec archive` fails inside the wrapper
- **THEN** `changeset check-archive` does not run
