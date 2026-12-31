# Spec Delta

## ADDED Requirements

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
