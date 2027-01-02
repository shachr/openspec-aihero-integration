# Tasks

## 1. Change-Set Subcommand and Preset Auto-Archive Trigger

- [x] 1.1 Implement `src/changeset.mjs`, wire `openspec-aihero changeset create|check-archive`, update `schemas/aihero/schema.yaml` and `presets/aihero.yaml`
- [x] 1.2 Add behavioral test `test/08-change-set-support.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Dogfood Fixes

- [x] 2.1 Record that change-set folder location is the only state and verify no stored status remains
- [x] 2.2 Run changeset check-archive after successful OpenSpec archiving in the terminal wrapper
- [x] 2.3 Update README and preset instructions and add behavioral tests

## 3. Spec Coverage Fixture

- [x] 3.1 Give the terminal archive fixture a `design.md` coverage section so archive preflight can succeed

## 4. Schema-Independent Change Sets

- [x] 4.1 Move the change-set archive trigger from the aihero preset to a project lifecycle written by setup
- [x] 4.2 Add the change-set apply order check and changeset check-order
- [x] 4.3 Report change-set progress, completion, and out-of-order warnings from archive
- [x] 4.4 Add behavioral tests

## 5. Archive Output and CLI Help

- [x] 5.1 Suppress the redundant no-completed-change-sets message when archive reports change-set progress
- [x] 5.2 Add changeset check-order and its description to CLI help
- [x] 5.3 Add behavioral tests for archive output and CLI help

## 9. Remove Empty Change-Set Message

- [x] 9.1 Stop printing "No completed change sets to archive." and update the test

## 10. Readable Progress and Archive Order Confirmation

- [x] 10.1 Print readable changeset check-archive progress and tell the lifecycle instruction to relay it
- [x] 10.2 Confirm out-of-order archive before changing files, add check-archive-order, and remove the post-archive warning
- [x] 10.3 Update tests and help, then run the test suite and strict validation

## 11. Single Archive Prompt and Order Message

- [x] 11.1 Fold the out-of-order warning into the usual archive prompt on a TTY
- [x] 11.2 End the out-of-order check-archive-order message with the confirmation sentence
- [x] 11.3 Add tests and run the test suite and strict validation

## Round 10: Change-set metadata instruction

- [x] R10.1 Tell agents to check for an existing x-change-set key instead of adding a second copy.
- [x] R10.2 Add tests and run npm test and strict validation

## Round 11: Duplicate metadata check for every schema

- [x] R11.1 Reject duplicate change metadata in the project-level before-archive check for every schema.
- [x] R11.2 Add tests and run npm test and strict validation

## Round 12: Replacement validation and stable setup

- [x] R12.1 Refuse changeset create with --replace-change when the named active change does not exist, before writing anything.
- [x] R12.2 Make setup refresh lifecycle instructions without adding blank lines, and keep repeated setup runs byte-stable.
- [x] R12.3 Add tests and run npm test and strict validation
