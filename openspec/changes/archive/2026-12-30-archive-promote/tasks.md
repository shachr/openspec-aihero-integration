# Tasks

## 1. Archive Promote Subcommand and Preset Lifecycle Trigger

- [x] 1.1 Implement `src/archive-promote.mjs`, wire `openspec-aihero archive-promote`, and add `change.archive.before` trigger in `presets/aihero.yaml`
- [x] 1.2 Add behavioral test `test/07-archive-promote.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Dogfood Fixes

- [x] 2.1 Implement openspec-aihero archive with ordered lifecycle actions and failure handling
- [x] 2.2 Document the terminal archive command in README and the AI Hero preset
- [x] 2.3 Add behavioral tests for successful archiving and stopped archive sequences
