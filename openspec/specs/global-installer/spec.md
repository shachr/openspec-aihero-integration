# global-installer Specification

## Purpose

Provides the global `openspec-aihero` CLI to install, update, uninstall, and verify pinned unchanged AI Hero skills globally without copying files into target repositories.

## Requirements

### Requirement: Global install tracks ownership and refuses to clobber unowned skills
`openspec-aihero install` SHALL install pinned unchanged AI Hero skills into `~/.claude/skills` and `~/.cursor/skills`, record owned files and SHA-256 hashes in a manifest under `XDG_DATA_HOME/openspec-aihero/manifest.json` (or platform data dir), and SHALL fail without `--force` if a same-named unowned skill already exists.

#### Scenario: Pre-existing unowned skill blocks install without force
- **WHEN** `~/.claude/skills/to-spec/SKILL.md` exists without being listed in the manifest and `openspec-aihero install` runs
- **THEN** the command exits non-zero refusing to clobber the unowned skill

### Requirement: Update and uninstall operate strictly on manifest-owned files
`openspec-aihero update` SHALL replace only manifest-owned files and `openspec-aihero uninstall` SHALL delete only manifest-listed files and the manifest itself, preserving all unowned user skills.

#### Scenario: Uninstall leaves user skills intact
- **WHEN** a user has an unrelated skill in `~/.claude/skills/my-custom-skill` and runs `openspec-aihero uninstall`
- **THEN** all manifest-owned files and the manifest are deleted while `my-custom-skill` remains untouched

### Requirement: Doctor verifies CLI, OpenSpec 2.5+, and upstream skill integrity
`openspec-aihero doctor` SHALL check CLI version, OpenSpec >= 2.5.0 availability, byte-identity of installed AI Hero skills against the pinned upstream manifest, and (inside a repo) preset link and minimum CLI version.

#### Scenario: Tampered global skill fails doctor
- **WHEN** an installed AI Hero skill file is modified on disk and `openspec-aihero doctor` runs
- **THEN** doctor exits non-zero reporting skill drift and prints a clear fix

### Requirement: Maintainers can bump vendored skills byte-for-byte
`npm run vendor:bump -- <sha>` SHALL replace the vendored skill set with the files of the same skills at the requested upstream commit, regenerate the manifest and the pinned commit used by doctor, and exit non-zero if any vendored file differs from upstream. Its check mode SHALL verify the current vendored files against the pinned upstream commit without changing them.

#### Scenario: Bump to a new upstream commit
- **WHEN** a maintainer runs the vendor bump command with a new upstream commit
- **THEN** vendored files, the manifest, and doctor's pinned commit match that commit

#### Scenario: Modified vendored file fails verification
- **WHEN** a vendored file differs from upstream and the verification command runs
- **THEN** it exits non-zero and names the differing file

### Requirement: Stock skills remain unchanged
The CLI SHALL NOT modify the vendored AI Hero skills or any `openspec-*` skills installed by OpenSpec.

#### Scenario: Global lifecycle preserves OpenSpec skills
- **WHEN** `install`, `update`, and `uninstall` run while OpenSpec skills are installed
- **THEN** every OpenSpec skill file remains byte-identical

### Requirement: Doctor supports machine-only checks
`openspec-aihero doctor --global` SHALL run only machine-level checks and skip repository checks.

#### Scenario: Global doctor inside an unlinked repository
- **WHEN** `openspec-aihero doctor --global` runs inside a repository that does not link the preset
- **THEN** doctor reports no repository checks

### Requirement: Global install paths and hashes work on Windows
On Windows, the home directory SHALL come from `USERPROFILE`, and the data directory SHALL be `%LOCALAPPDATA%/openspec-aihero` rather than an XDG directory. Integrity hashes SHALL normalize CRLF to LF before hashing. Commands SHALL be invoked with an argument array and `shell: false`.

#### Scenario: Simulated Windows directories and CRLF checkout
- **WHEN** path logic runs with `platform=win32` and a checkout uses CRLF line endings
- **THEN** the data directory is under LOCALAPPDATA and integrity hashes match the LF content

### Requirement: Windows command resolver lives in the global installer
On Windows, the shared command resolver SHALL locate the JavaScript entry of `openspec` from local and PATH directories and run it with Node. Every caller SHALL use child-process options with `shell: false`.

#### Scenario: Windows command resolution avoids a shell
- **WHEN** a command is resolved and executed through the shared helper
- **THEN** the child process is started with an argument array and `shell: false`

### Requirement: CLI help lists supported flags
openspec-aihero --help SHALL list every flag the CLI parser accepts. For setup and link, it SHALL describe --use as a comma-separated preset list with default aihero,bugfix,docs-only.

#### Scenario: Help lists use and other flags
- **WHEN** the user runs openspec-aihero --help
- **THEN** the help includes --use with its description and every other supported flag

### Requirement: Suggested fixes preserve user files
The CLI SHALL NOT suggest a fix that overwrites user-modified skills, unowned skills, or other user files. When installed skills have local edits, doctor SHALL tell the user to back up those edits before restoring the pinned skills.

#### Scenario: Drifted skill fix
- **WHEN** doctor finds an edited installed skill
- **THEN** its fix tells the user to back up local edits and does not recommend install --force
