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
