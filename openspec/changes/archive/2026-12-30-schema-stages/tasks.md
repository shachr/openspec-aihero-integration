# Tasks

## 1. Custom AI Hero Schema in Preset Collection

- [x] 1.1 Add `schemas/aihero/schema.yaml` and templates, and switch `presets/aihero.yaml` to `schema: aihero`
- [x] 1.2 Add behavioral test `test/05-schema-stages.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Layout Audit Before Implementation

- [x] 2.1 Require a passing check-layout before /implement-spec in the apply instruction and test it

## 3. Design Artifact and Spec Coverage

- [x] 3.1 Rename the AI Hero spec artifact to `design` at `design.md`
- [x] 3.2 Add `check-spec-coverage` and require the coverage section in the design instruction
- [x] 3.3 Add behavioral tests for missing, unknown, complete, renamed, removed, and non-aihero coverage

## 4. Coverage Section in Design Template

- [x] 4.1 Add the OpenSpec coverage section to the aihero design template and test it

## 5. Confirmed Contract Decisions

- [x] 5.1 Update the grilling instruction to require user confirmation of each contract section and add a test

## 6. Glossary Delta Template and Purpose Length

- [x] 6.1 Add the glossary-delta.md template and point the grilling instruction to it and the AI Hero format
- [x] 6.2 Require a 50-character Purpose for new capabilities in the specs instruction
- [x] 6.3 Add tests and run the test suite and strict validation

## 7. Glossary Delta Subheadings

- [x] 7.1 Replace the Group: line in the glossary-delta template and grilling instruction with ### <Subheading> under ## ADDED Terms
- [x] 7.2 Update the template test and run the test suite and strict validation
