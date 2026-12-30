# Tasks

## 1. Golden-Path Presets, Schemas, and Classifier Subcommand

- [x] 1.1 Add `schemas/{bugfix,docs-only}`, `presets/{bugfix,docs-only}.yaml`, and `src/classify-schema.mjs` wired to `openspec-aihero classify-schema`
- [x] 1.2 Add behavioral test `test/06-golden-path-classification.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Promote Back to aihero

- [x] 2.1 Add classify-schema --promote and refuse when apply has started
- [x] 2.2 Add disqualifiers to bugfix and docs-only specs and tasks instructions
- [x] 2.3 Add classify-schema --check-fit for strong golden-path mismatches
- [x] 2.4 Add behavioral tests for promote, refusal, and the fit check
