# Tasks

## 1. Dynamic Change-Set Update Subcommand

- [x] 1.1 Add `updateChangeSet` to `src/changeset.mjs`, wire `openspec-aihero changeset update`, and update `schemas/aihero/schema.yaml`
- [x] 1.2 Add behavioral test `test/09-dynamic-changeset-updates.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Dogfood Fixes

- [x] 2.1 Remove stub source changes after a split and warn when retaining sources with artifacts
- [x] 2.2 Update schema instructions and add behavioral tests for both split outcomes
