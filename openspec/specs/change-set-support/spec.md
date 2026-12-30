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

### Requirement: Change sets work through project lifecycle for every schema
The aihero preset SHALL NOT declare the change-set archive trigger. Setup SHALL merge a project-level lifecycle into openspec/config.yaml idempotently, without duplicating preset action ids. That lifecycle SHALL check change-set archiving after archive, and SHALL block apply while an earlier change-set member is not done. A member is done when all its tracked tickets or tasks are ticked, or it is archived. The failure SHALL name the blocking member.

#### Scenario: Setup writes the project lifecycle once
- **WHEN** setup runs twice in a repository
- **THEN** openspec/config.yaml contains one lifecycle block with the change-set archive check and the apply order check, and lifecycle actions resolve without duplicate action ids

#### Scenario: Apply order names the blocking member
- **WHEN** a change belongs to a change set and an earlier member is not done
- **THEN** changeset check-order exits non-zero and names that earlier member

### Requirement: Terminal archive reports change-set progress for every schema
openspec-aihero archive SHALL, after archiving a change that belongs to a change set, report progress such as the number archived of the total and the next member, archive the set when the last member is archived, and warn without blocking when the member is archived before an earlier member.

#### Scenario: Archive reports progress and warns on out-of-order archive
- **WHEN** a later member of a change set is archived before an earlier member
- **THEN** archive succeeds, reports how many members are archived and the next member, and warns that the member was archived out of order

### Requirement: Archive omits redundant change-set output
When openspec-aihero archive reports change-set progress, it SHALL NOT print "No completed change sets to archive.". It SHALL print that message only when the archived change is not in any change set and no change set was archived.

#### Scenario: Change-set member archive
- **WHEN** openspec-aihero archive archives a member of a change set
- **THEN** the output reports change-set progress and does not print "No completed change sets to archive."

#### Scenario: Standalone change archive
- **WHEN** openspec-aihero archive archives a change outside any change set and no change set was archived
- **THEN** the output may print "No completed change sets to archive."

### Requirement: CLI help lists the change-set order check
openspec-aihero help SHALL list changeset check-order with a one-line description.

#### Scenario: Show help
- **WHEN** the user runs openspec-aihero --help
- **THEN** the help lists changeset check-order and describes that it blocks apply until earlier change-set members are done
