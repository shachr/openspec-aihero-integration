# archive-promote Specification

## Purpose

Promotes accepted unnumbered ADRs and merges `glossary-delta.md` into root `docs/adr/` and `GLOSSARY.md` via `openspec-aihero archive-promote` triggered by `presets/aihero.yaml`.

## Requirements

### Requirement: Archive promote numbers accepted ADRs and merges glossary delta
`openspec-aihero archive-promote` SHALL move accepted ADRs from `openspec/changes/<id>/adrs/` into sequentially numbered `docs/adr/NNNN-<slug>.md`, skip rejected/deferred ADRs, and merge glossary-delta.md into root GLOSSARY.md in place.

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
The aihero preset SHALL configure an auto change.apply.before lifecycle action whose instructions run openspec-aihero check-layout --repo . --change <change-id>. The instructions SHALL name the minimum CLI version and the doctor fallback, and SHALL NOT invoke a removed classification or fit command.

#### Scenario: Apply before action is configured
- **WHEN** openspec lifecycle actions --at change.apply.before runs in a linked repository
- **THEN** it lists the auto apply-preflight action with the check-layout and spec-coverage commands and no retired fit-check command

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

### Requirement: Glossary delta merges in place in the AI Hero format
archive-promote SHALL apply glossary-delta.md to the root GLOSSARY.md in place. ADDED inserts under ## Language, before the first subheading, or under the ### subheading that contains the term in ## ADDED Terms, creating that subheading at the end of ## Language if missing. MODIFIED replaces only that term block, REMOVED deletes it, and RENAMED changes only the term header. Every other byte SHALL stay unchanged.

#### Scenario: AI Hero glossary keeps its format
- **WHEN** a glossary delta adds, modifies, and renames terms in a root GLOSSARY.md that has a description, _Avoid_ lines, and subheadings
- **THEN** only the touched term blocks and inserted blocks change, and the description, _Avoid_ lines, and subheadings remain

### Requirement: Missing root glossary is created in the AI Hero shape
When the root GLOSSARY.md does not exist and glossary-delta.md adds terms, archive-promote SHALL create GLOSSARY.md with a heading named from the package name or repository folder name, a description line without template placeholders, and ## Language.

#### Scenario: First glossary term creates the file
- **WHEN** there is no root GLOSSARY.md and glossary-delta.md adds a term
- **THEN** GLOSSARY.md is created with that context heading, a description line, ## Language, and the added term

### Requirement: Glossary delta merge is all-or-nothing
archive-promote SHALL fail without changing GLOSSARY.md or promoting ADRs when an ADDED term already exists, a MODIFIED, REMOVED, or RENAMED-from term is missing, a RENAMED-to term already exists, glossary-delta.md has non-whitespace content but no parsed operations, or GLOSSARY-MAP.md exists. The GLOSSARY-MAP.md failure SHALL say "multi-context glossaries not supported yet". These failures SHALL be restored by the archive rollback when promotion has already changed files.

#### Scenario: Conflicting glossary operation fails
- **WHEN** glossary-delta.md adds a term that already exists
- **THEN** archive-promote exits non-zero and leaves GLOSSARY.md unchanged

#### Scenario: Multi-context glossary is refused
- **WHEN** GLOSSARY-MAP.md exists at the repository root
- **THEN** archive-promote exits non-zero and says multi-context glossaries not supported yet

### Requirement: Archive preflight checks the glossary delta
openspec-aihero archive SHALL structurally check glossary-delta.md before promotion and SHALL stop without changing files when that check fails.

#### Scenario: Invalid glossary delta stops archive
- **WHEN** glossary-delta.md cannot be applied to GLOSSARY.md
- **THEN** archive exits non-zero in preflight and leaves the change folder and GLOSSARY.md unchanged

### Requirement: Archive instruction leaves glossary judgment to the agent
The archive-promote lifecycle instructions SHALL tell the agent to fill the description of a glossary created by archive, and SHALL leave to the agent whether a term belongs in the glossary and updating bold cross-references after a rename.

#### Scenario: Agent reads archive instructions
- **WHEN** the archive-promote lifecycle instructions are read
- **THEN** they mention filling a created glossary description and the agent judgments about glossary membership and cross-references

### Requirement: New capability specs need a Purpose of at least 50 characters
openspec-aihero archive preflight and archive-promote SHALL refuse when a change spec for a capability that does not yet exist under openspec/specs has a ## Purpose shorter than 50 characters. The refusal SHALL name the spec and tell the agent to expand the Purpose. The check SHALL count characters only.

#### Scenario: Short Purpose on a new capability
- **WHEN** a new capability spec has a ## Purpose shorter than 50 characters
- **THEN** archive preflight and archive-promote exit non-zero, name the spec, and ask the agent to expand the Purpose

### Requirement: Archive names duplicate metadata keys
When openspec-aihero archive receives OpenSpec's generic unreadable-preset error and the change's .openspec.yaml contains duplicate YAML keys, archive SHALL fail with a message naming the duplicate key and the file. Other unreadable-preset errors SHALL retain their original message.

#### Scenario: Duplicate key in change metadata
- **WHEN** archive runs for a change whose .openspec.yaml repeats skip_specs and OpenSpec cannot determine the preset
- **THEN** archive fails, names skip_specs and the .openspec.yaml file, and leaves the change unarchived

### Requirement: Archive promotion rejects duplicate metadata keys first
Before any other check or file change, archive-promote SHALL parse the change's .openspec.yaml for duplicate YAML keys. If it finds a duplicate, it SHALL fail, name the duplicate key and the file, and leave files unchanged. No other metadata parse error SHALL be turned into a duplicate-key error.

#### Scenario: Agent path promotes a change with duplicate metadata
- **WHEN** the agent runs archive-promote before openspec archive and .openspec.yaml contains a duplicate key
- **THEN** archive-promote exits non-zero, names the duplicate key and the file, and promotes nothing

### Requirement: Out-of-order archive message does not suggest --yes
When archive stops because a change is archived before an earlier change-set member and the run is not interactive, the message SHALL tell the user to confirm and then run archive without `--yes`. The behavior of `--yes` SHALL be unchanged.

#### Scenario: Non-interactive out-of-order archive
- **WHEN** a later change-set member is archived out of order without a TTY and without `--yes`
- **THEN** the command exits non-zero, changes nothing, and tells the user to confirm and rerun archive without `--yes`
