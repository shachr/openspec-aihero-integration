# openspec-aihero-setup Specification

## Purpose

Links a target repository to the pinned `aihero` OpenSpec preset, enforces the local markdown issue tracker under `openspec/changes/<id>/`, and verifies health with `openspec-aihero doctor` without copying scripts or schemas into the target repo.

## Requirements

### Requirement: Setup links the OpenSpec preset without copying files into the target repo
`openspec-aihero setup` SHALL write a pinned `presets:` entry into `openspec/config.yaml`, create `docs/agents/issue-tracker.md` and `docs/agents/domain.md` when missing, run `openspec-aihero doctor`, and SHALL NOT copy schemas or scripts into the target repository.

#### Scenario: Path-linked preset resolves in OpenSpec CLI
- **WHEN** `openspec-aihero setup --target <repo> --path <collection>` runs after `openspec-aihero install`
- **THEN** `openspec new change` in `<repo>` creates a change with `preset: aihero` and neither `openspec/schemas/` nor `scripts/` is created in `<repo>`

### Requirement: Setup fails clearly when required settings are overridden
Without `--force`, `openspec-aihero setup` SHALL exit non-zero if an existing `docs/agents/issue-tracker.md` does not contain the literal path `openspec/changes/`, or if `openspec/config.yaml` pins an incompatible schema. Setup SHALL NOT infer the tracker's meaning from natural-language patterns.

#### Scenario: GitHub issue tracker override fails without force
- **WHEN** `docs/agents/issue-tracker.md` configures `gh issue create` without naming `openspec/changes/` and `openspec-aihero setup` runs without `--force`
- **THEN** setup exits non-zero explaining the overridden setting

#### Scenario: Compatible structural tracker path
- **WHEN** an existing tracker file contains `openspec/changes/` and setup runs without `--force`
- **THEN** setup does not reject that file based on words or phrases elsewhere in it

### Requirement: Setup points agent instruction files to the issue tracker
`openspec-aihero setup` SHALL ensure both root `AGENTS.md` and `CLAUDE.md` point to `docs/agents/issue-tracker.md`, creating either file when missing and preserving surrounding user content. A `CLAUDE.md` that imports `AGENTS.md` with `@AGENTS.md` SHALL be left unchanged when `AGENTS.md` contains the pointer. Rerunning setup SHALL add no duplicates.

#### Scenario: Only one agent instruction file exists
- **WHEN** a repository has only `CLAUDE.md` and setup runs twice
- **THEN** `CLAUDE.md` contains one pointer block, its existing content is preserved, and `AGENTS.md` is created with the same pointer

### Requirement: Doctor recommends setup when the preset is not linked
When a repository does not link the `aihero` preset, `openspec-aihero doctor` SHALL fail and tell the user to run `openspec-aihero setup` first.

#### Scenario: Repository without preset
- **WHEN** doctor runs in a repository without the preset link
- **THEN** it exits non-zero and says to run `openspec-aihero setup` first

### Requirement: Setup preserves OpenSpec-managed skills
`openspec-aihero setup` SHALL leave every `openspec-*` skill installed by OpenSpec unchanged.

#### Scenario: Setup after OpenSpec init
- **WHEN** OpenSpec initializes a repository with Claude Code and Cursor skills and setup then runs
- **THEN** all `openspec-*` skill files and links remain unchanged

### Requirement: Doctor checks tracker configuration and agent pointers
In repository mode, `openspec-aihero doctor` SHALL fail when `docs/agents/issue-tracker.md` is missing or does not name local markdown under `openspec/changes/<id>/`, including `design.md` and `tickets/`. It SHALL also fail when `AGENTS.md` or `CLAUDE.md` does not point to the tracker, unless `CLAUDE.md` imports an `AGENTS.md` that contains the pointer. Each failure SHALL recommend `openspec-aihero setup`.

#### Scenario: Tracker configuration is missing
- **WHEN** doctor runs in a repository without a valid local tracker configuration
- **THEN** doctor exits non-zero and recommends `openspec-aihero setup`

#### Scenario: Agent pointer is missing
- **WHEN** either agent instruction file lacks the tracker pointer and `CLAUDE.md` does not import a configured `AGENTS.md`
- **THEN** doctor exits non-zero and recommends `openspec-aihero setup`

### Requirement: Setup reports doctor results
`openspec-aihero setup` SHALL print doctor failures and warnings together with their fix commands instead of only reporting that doctor passed. Setup SHALL exit non-zero when doctor fails.

#### Scenario: Doctor reports a warning during setup
- **WHEN** setup completes its writes and doctor returns a warning
- **THEN** setup prints the warning and its fix command

#### Scenario: Doctor fails during setup
- **WHEN** setup completes its writes and doctor fails
- **THEN** setup prints each failure and its fix command and exits non-zero

### Requirement: Setup writes portable preset paths
When setup links a local preset path, it SHALL write that repo-relative or absolute path with forward slashes.

#### Scenario: Windows preset path uses forward slashes
- **WHEN** setup links a preset path that contains backslashes
- **THEN** `openspec/config.yaml` stores the path with forward slashes

### Requirement: Setup enables missing OpenSpec workflows
`openspec-aihero setup` SHALL add only the missing workflows among `propose`, `explore`, `apply`, `update`, `sync`, `archive`, and `verify` to the current OpenSpec workflows, set profile `custom`, run `openspec update`, and print exactly what changed. It SHALL never remove existing workflows and SHALL invoke OpenSpec with an argument array and `shell: false`. `openspec-aihero uninstall` SHALL NOT revert workflow settings. Doctor SHALL still fail when a required workflow is missing.

#### Scenario: Setup adds only missing workflows
- **WHEN** the configured workflows are `propose`, `feedback`, and `explore` and setup runs
- **THEN** the workflows become the previous list plus `apply`, `update`, `sync`, `archive`, and `verify`, the profile is `custom`, `openspec update` runs, and setup prints the workflows it added and that it kept `feedback`

#### Scenario: Setup leaves complete workflow settings unchanged
- **WHEN** all seven workflows are configured and the profile is `custom`
- **THEN** setup does not change the workflow settings and prints that no workflow changes were needed

### Requirement: Setup merges the preset link into existing config
`openspec-aihero setup` SHALL merge its preset link into an existing `openspec/config.yaml`, preserving other settings and comments, and repeated runs SHALL NOT duplicate the preset link.

#### Scenario: Existing config keeps its settings
- **WHEN** `openspec/config.yaml` contains `schema: spec-driven`, a context, and a comment, and setup runs twice
- **THEN** the schema, context, and comment remain and the preset link appears once

### Requirement: Setup agent judges issue tracker configuration
The `openspec-aihero-setup` skill SHALL instruct the agent to read any existing `docs/agents/issue-tracker.md` before setup, explain any incompatibility with the local markdown tracker, and ask the user before overwriting an incompatible or customized file. After setup, the agent SHALL read the resulting file and confirm that it directs all work to the local markdown tracker.

#### Scenario: Existing tracker uses an external tracker
- **WHEN** the agent finds an existing tracker that directs work to GitHub, GitLab, `.scratch/`, or another external tracker
- **THEN** the skill tells the agent to stop and ask the user whether to replace it before running setup

### Requirement: Setup preserves existing agent documents
Setup SHALL leave an existing docs/agents/domain.md unchanged, and SHALL leave an existing compatible docs/agents/issue-tracker.md unchanged, unless --force is given. Setup SHALL create either file from its template when missing. With --force, setup SHALL write both templates. Repeated setup SHALL be byte-stable.

#### Scenario: Existing domain document
- **WHEN** a repository has an existing docs/agents/domain.md and setup runs without --force
- **THEN** setup keeps that file byte-for-byte and a second run leaves the repository unchanged

#### Scenario: Existing compatible tracker
- **WHEN** a repository has a customized compatible docs/agents/issue-tracker.md and setup runs without --force
- **THEN** setup keeps that file byte-for-byte

#### Scenario: Explicit force
- **WHEN** setup runs with --force
- **THEN** setup writes the templates for docs/agents/domain.md and docs/agents/issue-tracker.md

### Requirement: Setup keeps an existing preset selection
When setup reruns without --use on an existing matching preset link, it SHALL keep that link's enabled presets and add aihero only if it is absent. An explicit --use SHALL set the given list.

#### Scenario: Rerun without use
- **WHEN** a repository links only aihero and bugfix and setup reruns without --use
- **THEN** the repository still links only aihero and bugfix

### Requirement: Doctor tracker failure recommends a safe fix
When the repository tracker configuration is missing or invalid, doctor SHALL name docs/agents/issue-tracker.md. If the file is missing, doctor SHALL recommend plain setup. If it exists but is incomplete, doctor SHALL recommend editing that file to keep its content.

#### Scenario: Missing or invalid tracker configuration
- **WHEN** doctor finds a missing or incomplete tracker configuration
- **THEN** doctor fails, names that file, and recommends setup for a missing file or a manual edit for an existing file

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
