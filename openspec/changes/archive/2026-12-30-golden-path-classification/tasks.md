# Tasks

## 1. Golden-Path Presets, Schemas, and Classifier Subcommand

- [x] 1.1 Add `schemas/{bugfix,docs-only}`, `presets/{bugfix,docs-only}.yaml`, and `src/classify-schema.mjs` wired to `openspec-aihero classify-schema`
- [x] 1.2 Add behavioral test `test/06-golden-path-classification.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass
