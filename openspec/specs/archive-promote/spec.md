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
