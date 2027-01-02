# Tasks

## 1. Golden-Path Presets, Schemas, and Classifier Subcommand

- [x] 1.1 Add `schemas/{bugfix,docs-only}`, `presets/{bugfix,docs-only}.yaml`, and `src/classify-schema.mjs` wired to `openspec-aihero classify-schema`
- [x] 1.2 Add behavioral test `test/06-golden-path-classification.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Promote Back to aihero

- [x] 2.1 Add classify-schema --promote and refuse when apply has started
- [x] 2.2 Add disqualifiers to bugfix and docs-only specs and tasks instructions
- [x] 2.3 Add classify-schema --check-fit for strong golden-path mismatches
- [x] 2.4 Add behavioral tests for promote, refusal, and the fit check

## 3. Golden-Path Apply Preflight and Promotion Guidance

- [x] 3.1 Add the golden-path apply.before preflight to the bugfix and docs-only presets
- [x] 3.2 Add the fit-check instruction to golden-path artifacts and the design-decision disqualifier to bugfix
- [x] 3.3 Report delta specs to revisit on promote and in grilling for promoted changes
- [x] 3.4 Add behavioral tests

## 4. Proposal Text in the Fit Check

- [x] 4.1 Scan What Changes, or the whole proposal when absent, for golden-path disqualifiers
- [x] 4.2 Add behavioral tests for each disqualifier, fallback scanning, and legitimate proposals

## 5. Agentic Classification

- [x] 5.1 Remove keyword and phrase matching and keep only listing, explicit switching, reason recording, and promotion
- [x] 5.2 Store match criteria and disqualifiers in golden-path schema descriptions
- [x] 5.3 Update proposal, preset, and artifact instructions to agentic wording
- [x] 5.4 Update README and replace tests with mechanical coverage

## 6. Purpose Length Guidance

- [x] 6.1 Require a 50-character Purpose for new capabilities in the bugfix specs instruction and test it

## 7. Duplicate Metadata Instructions

- [x] 7.1 Reword proposal instructions to preserve existing metadata keys
- [x] 7.2 Audit other schema instructions and test the updated instructions
