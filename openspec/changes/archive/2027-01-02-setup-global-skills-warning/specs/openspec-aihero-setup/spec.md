## ADDED Requirements

### Requirement: Setup warns when OpenSpec refuses to refresh shared global skills
When `openspec update` fails only because OpenSpec refuses to refresh shared global `openspec-*` skills that contain edits or could not be verified, `openspec-aihero setup` SHALL still complete all repository setup, exit 0, and print a warning.

#### Scenario: Refusal during setup
- **WHEN** the global OpenSpec config lacks a required workflow or the custom profile, the global `openspec-*` skills in `~/.agents/skills` and `~/.claude/skills` have no install record, and `openspec-aihero setup --target . --path <dir>` runs
- **THEN** setup exits 0, prints `OpenSpec + AI Hero repo setup complete:`, the preset link, tracker, and `AGENTS.md`/`CLAUDE.md` pointers are written, and the output contains a `WARNING:` that lists each file OpenSpec listed, such as `~/.agents/skills/openspec-explore/SKILL.md`, and includes `openspec update --force`

### Requirement: The global skills warning is actionable
The warning SHALL list the affected files as OpenSpec reported them, say the repository is set up but the shared global skills were not refreshed, and tell the user to review those files and run `openspec update --force` themselves, noting that this discards local edits and affects every repository on the machine.

#### Scenario: Warning names the consequences
- **WHEN** setup prints the warning for refused global skills
- **THEN** the warning says the repository is set up, says the shared global skills were not refreshed, says to review the listed files, and says that `openspec update --force` discards edits and affects every repository on the machine

#### Scenario: Global skills left unchanged
- **WHEN** setup prints the warning for refused global skills
- **THEN** every listed global skill file has the same content as before setup

#### Scenario: Repeated setup
- **WHEN** setup succeeded with the warning and runs again while the global skills are still unverifiable
- **THEN** the global config is already complete, so setup does not run `openspec update`, prints no warning, exits 0, and leaves the repository unchanged

#### Scenario: Empty or missing global skills directories
- **WHEN** `~/.agents/skills` and `~/.claude/skills` are missing or contain no `openspec-*` skills and setup runs `openspec update`
- **THEN** setup prints no shared-skills warning; if the required skills are still missing afterwards, doctor fails setup as before

#### Scenario: Only some skills unverifiable
- **WHEN** OpenSpec refuses and lists only some of the global skill files
- **THEN** the warning lists exactly those files and no others

#### Scenario: Edited skills
- **WHEN** OpenSpec refuses because global skill files were edited after installation
- **THEN** setup prints the warning listing those files, and the edited files keep their content

#### Scenario: Paths containing spaces
- **WHEN** the home directory path contains spaces and OpenSpec lists affected files
- **THEN** the warning lists each file path unchanged, including its spaces

#### Scenario: JSON output
- **WHEN** setup prints the warning and `--json` is given
- **THEN** setup exits 0 and the JSON result reports `"ok": true` and includes the warning text among its actions

### Requirement: Setup adds no flag to overwrite shared global skills
`openspec-aihero setup` SHALL NOT offer a flag that passes `--force` to `openspec update`. Setup's existing `--force` SHALL keep its current meaning and SHALL NOT discard edits to shared global skills.

#### Scenario: Setup force does not overwrite global skills
- **WHEN** setup runs with `--force` and `openspec update` refuses to refresh shared global skills
- **THEN** setup prints the warning, exits 0, and the global skill files are unchanged

#### Scenario: No pass-through flag
- **WHEN** the user runs `openspec-aihero --help`
- **THEN** setup lists no flag for replacing global skills

### Requirement: Other OpenSpec update failures still fail setup
When `openspec update` fails for any reason other than only the shared-skills refusal, setup SHALL fail with exit 1 and report `openspec update failed` with OpenSpec's message, as before.

#### Scenario: Different update failure
- **WHEN** `openspec update` fails for a reason other than the shared-skills refusal
- **THEN** setup fails with exit 1 and reports `openspec update failed` with OpenSpec's message

#### Scenario: Refusal together with another update error
- **WHEN** `openspec update` output contains the refusal and also reports another error
- **THEN** setup fails with exit 1 and reports `openspec update failed`
