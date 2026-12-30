# Tasks

## 1. Archive Promote Subcommand and Preset Lifecycle Trigger

- [x] 1.1 Implement `src/archive-promote.mjs`, wire `openspec-aihero archive-promote`, and add `change.archive.before` trigger in `presets/aihero.yaml`
- [x] 1.2 Add behavioral test `test/07-archive-promote.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Dogfood Fixes

- [x] 2.1 Implement openspec-aihero archive with ordered lifecycle actions and failure handling
- [x] 2.2 Document the terminal archive command in README and the AI Hero preset
- [x] 2.3 Add behavioral tests for successful archiving and stopped archive sequences

## 3. Apply and Archive Layout Preflight

- [x] 3.1 Add the auto change.apply.before preflight action for check-layout and the golden-path fit check
- [x] 3.2 Run check-layout in the archive preflight
- [x] 3.3 Add behavioral tests for the apply.before action and the archive layout preflight

## 4. All-or-Nothing Archive

- [x] 4.1 Snapshot and restore promotion paths when archive fails
- [x] 4.2 Test restoration after a failing delta merge

## 5. Spec Coverage Preflight

- [x] 5.1 Include check-spec-coverage in the apply.before preflight instructions
- [x] 5.2 Make archive preflight fail when aihero spec coverage fails, and test it

## 6. Windows Process Invocation

- [x] 6.1 Move this slice's Windows process invocation into this slice and run the tests
- [x] 6.2 Restore promotion paths when promotion or OpenSpec archive throws, and add a regression test

## 7. Rollback Note Formatting

- [x] 7.1 Put the rollback note on its own line and add a behavioral test

## 8. Remove Retired Fit Command

- [x] 8.1 Remove the retired golden-path fit command from the aihero apply preflight and update its test

## 9. In-Place Glossary Delta Merge

- [x] 9.1 Parse glossary-delta.md sections and merge them in place into the AI Hero glossary format
- [x] 9.2 Fail all-or-nothing on glossary conflicts, unparsed content, and GLOSSARY-MAP.md, and check the delta in the archive preflight
- [x] 9.3 Create a missing root glossary in the AI Hero shape and document the agent instructions
- [x] 9.4 Add tests for round trips, failure modes, rollback, GLOSSARY-MAP refusal, and lazy creation

## 10. Glossary Subheadings and Purpose Length

- [x] 10.1 Place ADDED terms by ### subheadings under ## ADDED Terms and reject Group: lines
- [x] 10.2 Refuse a new capability spec whose Purpose is shorter than 50 characters in archive preflight and archive-promote
- [x] 10.3 Update tests and run the test suite and strict validation

## Round 10: Duplicate metadata diagnostics

- [x] R10.1 Name duplicate metadata keys and the metadata file when archive reports an unreadable preset.
- [x] R10.2 Add tests and run npm test and strict validation

## Round 11: Duplicate metadata check before promotion

- [x] R11.1 Check for duplicate change metadata keys first in archive-promote, before promoting anything.
- [x] R11.2 Add tests and run npm test and strict validation
