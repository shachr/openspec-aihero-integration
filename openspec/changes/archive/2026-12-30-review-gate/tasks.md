# Tasks

## 1. Review Gate Subcommand, Preset Trigger, and README

- [x] 1.1 Implement `src/review-gate.mjs`, wire `openspec-aihero review-gate`, update `schemas/aihero/schema.yaml`, `presets/aihero.yaml`, and `README.md`
- [x] 1.2 Add behavioral test `test/11-review-gate.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Dogfood Fixes

- [x] 2.1 Update review-gate to compare tickets against git HEAD or --base and test both
- [x] 2.2 Document setup hooks, agent instruction pointers, doctor checks, split cleanup, terminal archiving, and vendored skill updates in README
