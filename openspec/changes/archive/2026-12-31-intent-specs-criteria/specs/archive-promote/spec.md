## ADDED Requirements

### Requirement: Out-of-order archive message does not suggest --yes
When archive stops because a change is archived before an earlier change-set member and the run is not interactive, the message SHALL tell the user to confirm and then run archive without `--yes`. The behavior of `--yes` SHALL be unchanged.

#### Scenario: Non-interactive out-of-order archive
- **WHEN** a later change-set member is archived out of order without a TTY and without `--yes`
- **THEN** the command exits non-zero, changes nothing, and tells the user to confirm and rerun archive without `--yes`
