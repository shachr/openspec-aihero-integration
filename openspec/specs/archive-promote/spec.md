# archive-promote Specification

## Purpose

Promotes accepted unnumbered ADRs and merges `glossary-delta.md` into root `docs/adr/` and `GLOSSARY.md` via `openspec-aihero archive-promote` triggered by `presets/aihero.yaml`.

## Requirements

### Requirement: Archive promote numbers accepted ADRs and merges glossary delta
`openspec-aihero archive-promote` SHALL move accepted ADRs from `openspec/changes/<id>/adrs/` into sequentially numbered `docs/adr/NNNN-<slug>.md`, skip rejected/deferred ADRs, and merge `glossary-delta.md` alphabetically into root `GLOSSARY.md`.

#### Scenario: Accepted ADR promoted and rejected ADR skipped
- **WHEN** `docs/adr/0002-existing.md` exists and a change has `use-grpc.md` (Accepted) and `use-soap.md` (Rejected)
- **THEN** `docs/adr/0003-use-grpc.md` is created and `use-soap.md` is skipped

### Requirement: Terminal archive runs lifecycle actions in order
`openspec-aihero archive --change <id> [--yes]` SHALL run the change's archive.before actions, including `archive-promote` for AI Hero changes, and then run `openspec archive <id>`, forwarding confirmation. It SHALL stop if any step fails and SHALL not run later steps.

#### Scenario: Terminal archive promotes documents and archives the change
- **WHEN** a user runs `openspec-aihero archive --change <id> --yes` for a completed AI Hero change
- **THEN** accepted ADRs and glossary terms are promoted and the change is archived

#### Scenario: Promotion fails
- **WHEN** an archive.before action fails
- **THEN** the command exits non-zero and leaves the change active

#### Scenario: Incomplete change without confirmation
- **WHEN** the change has incomplete tasks and the command runs without `--yes`
- **THEN** the command exits non-zero without promoting documents or archiving the change

### Requirement: Archive documentation points terminal users to the wrapper
The README and the AI Hero preset lifecycle instructions SHALL direct humans archiving from a terminal to `openspec-aihero archive --change <id>`.

#### Scenario: Read preset archive instructions
- **WHEN** a user reads the AI Hero preset or README
- **THEN** it names `openspec-aihero archive --change <id>` as the terminal archiving command

### Requirement: Apply preflight runs before implementation
The aihero preset SHALL configure an auto `change.apply.before` lifecycle action whose instructions run `openspec-aihero check-layout --repo . --change <change-id>` and `openspec-aihero classify-schema --check-fit --change <change-id>`, and say to run `--promote` when the fit check fails. The instructions SHALL name the minimum CLI version and the doctor fallback.

#### Scenario: Apply before action is configured
- **WHEN** `openspec lifecycle actions --at change.apply.before` runs in a linked repository
- **THEN** it lists the auto apply-preflight action with the check-layout and fit-check commands

### Requirement: Archive preflight checks layout
`openspec-aihero archive` SHALL run `check-layout` before promotion or archive and SHALL stop without changing files when the layout audit fails.

#### Scenario: Layout violation blocks archive
- **WHEN** a root `.scratch/` exists and `openspec-aihero archive` runs
- **THEN** archive exits non-zero, reports the layout failure, and leaves the change folder in place

### Requirement: Archive restores promotion when archive fails
`openspec-aihero archive` SHALL snapshot the change `adrs/` folder, `docs/adr/`, and `GLOSSARY.md` before archive-promote, and SHALL restore them if promotion fails or `openspec archive` fails or aborts, including when either step throws an exception.

#### Scenario: Failed delta merge restores promoted files
- **WHEN** archive-promote succeeds and `openspec archive` fails while merging specs
- **THEN** the change ADRs, `docs/adr/`, and `GLOSSARY.md` match their state before archive

#### Scenario: Promotion exception restores promoted files
- **WHEN** promotion moves an ADR and then throws while reading or writing the glossary
- **THEN** archive exits non-zero and restores the change ADRs, promoted ADRs, and glossary

### Requirement: Preflights check spec coverage for aihero changes
The auto `change.apply.before` action SHALL instruct the agent to run `openspec-aihero check-spec-coverage` for aihero changes. `openspec-aihero archive` SHALL run that check before promotion and SHALL stop without changing files when it fails.

#### Scenario: Archive stops when coverage is incomplete
- **WHEN** an aihero change has delta requirements that `design.md` does not cover
- **THEN** `openspec-aihero archive` exits non-zero and leaves the change folder in place

### Requirement: Archive invokes OpenSpec without a shell
`openspec-aihero archive` SHALL invoke OpenSpec through the shared command resolver with an argument array and `shell: false`.

#### Scenario: Archive runs OpenSpec on Windows
- **WHEN** archive runs on Windows
- **THEN** OpenSpec is resolved to its JavaScript entry when available and invoked without a shell

### Requirement: Archive rollback note is on its own line
When archive restores promoted files after a failure, the rollback note SHALL appear on its own line, separate from the OpenSpec output.

#### Scenario: Failed archive separates the rollback note
- **WHEN** archive fails after promotion and restores promoted files
- **THEN** the error contains the rollback note on a separate line after the OpenSpec output
