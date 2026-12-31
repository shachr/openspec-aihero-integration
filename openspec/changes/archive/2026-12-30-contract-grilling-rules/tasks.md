# Tasks

## 1. Mandatory Contract Grilling Rules

- [x] 1.1 Update `schemas/aihero/templates/grilling-context.md` and `src/validate-grilling.mjs` with mandatory contract checks
- [x] 1.2 Add behavioral CLI test `test/04-contract-grilling-rules.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Dogfood Fixes

- [x] 2.1 Make TODO and TBD checks case-sensitive while keeping assumption checks case-insensitive
- [x] 2.2 Add a behavioral test for todo-domain contracts and placeholders

## 3. Agentic Judgment of Contract Decisions

- [x] 3.1 Remove natural-language patterns and minimum-length checks from validate-grilling, retaining required non-empty sections and literal template placeholders
- [x] 3.2 Update the grilling template to require explicit user confirmation of each contract section
- [x] 3.3 Update tests and run the test suite and strict validation
