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
