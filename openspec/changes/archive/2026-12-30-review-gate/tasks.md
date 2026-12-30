# Tasks

## 1. Review Gate Subcommand, Preset Trigger, and README

- [x] 1.1 Implement `src/review-gate.mjs`, wire `openspec-aihero review-gate`, update `schemas/aihero/schema.yaml`, `presets/aihero.yaml`, and `README.md`
- [x] 1.2 Add behavioral test `test/11-review-gate.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Dogfood Fixes

- [x] 2.1 Update review-gate to compare tickets against git HEAD or --base and test both
- [x] 2.2 Document setup hooks, agent instruction pointers, doctor checks, split cleanup, terminal archiving, and vendored skill updates in README

## 3. Layout Audit in the Review Gate

- [x] 3.1 Keep check-layout, including ticket locations, in the review gate and update the README
- [x] 3.2 Add a behavioral test that misplaced tickets block the review gate

## 4. Golden-Path Review Gate

- [x] 4.1 Test the review gate on bugfix and docs-only changes
- [x] 4.2 Test the bugfix and docs-only schema flow through apply tracking and archive

## 5. Design Artifact and Spec Coverage

- [x] 5.1 Point review-gate and README at `design.md`
- [x] 5.2 Run spec coverage in the review gate for aihero changes and test a missing coverage section

## 6. Windows Hardening

- [x] 6.1 Invoke OpenSpec from the review gate with an argument array and shell false, and document Windows confirmation steps

## 7. Windows Process Invocation

- [x] 7.1 Limit the review-gate proposal text to the review-gate call site

## 8. Workflow Documentation and Change-Set Lifecycle

- [x] 8.1 Document in the README that setup enables missing OpenSpec workflows
- [x] 8.2 Expect the project change-set archive action in the review-gate lifecycle test

## 9. Agentic Review and Documentation

- [x] 9.1 Add the agent judgment of contract sections to the review-gate lifecycle instruction
- [x] 9.2 Add the README section Deterministic vs agentic checks and clarify the agentic classification workflow
- [x] 9.3 Update tests and run the test suite and strict validation

## 10. Glossary Delta Check

- [x] 10.1 Run the structural glossary-delta check in the review gate for aihero changes
- [x] 10.2 Test an invalid glossary delta and a GLOSSARY-MAP.md refusal, and document the check in the README

## 11. Purpose Length in the Review Gate

- [x] 11.1 Refuse the review gate when a new capability spec has a Purpose shorter than 50 characters
- [x] 11.2 Test a short bugfix Purpose and update the README

## Round 10: Duplicate metadata diagnostics

- [x] R10.1 Name duplicate metadata keys and the metadata file when review-gate reports an unreadable preset.
- [x] R10.2 Add tests and run npm test and strict validation
