## MODIFIED Requirements

### Requirement: Deferred work is documented for future agents
Deferred features and owner follow-ups for this repository SHALL be recorded as separate self-contained GitHub issues in `shachr/openspec-aihero-integration`, labeled `backlog`. Each issue SHALL describe what it is, current behavior, problem or risk, reason for deferral, intended approach and constraints, and references, using the sections "What it is", "Current behavior", "Problem or risk", "Why it was deferred", "Intended approach and constraints", and "References".

#### Scenario: Agent defers a code follow-up
- **WHEN** an agent defers a code or design follow-up whose intended approach is already defined
- **THEN** it opens one GitHub issue in `shachr/openspec-aihero-integration` labeled `backlog` and `code`, containing all six sections: "What it is", "Current behavior", "Problem or risk", "Why it was deferred", "Intended approach and constraints", and "References"
- **AND** it does not add the item to `docs/todo.md`

#### Scenario: Agent opens the deferred work list
- **WHEN** an agent follows the deferred-work links in `README.md`
- **THEN** one link leads directly to https://github.com/shachr/openspec-aihero-integration/issues?q=label%3Abacklog and the other leads to `docs/todo.md`, which links to the same filtered list

## ADDED Requirements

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
