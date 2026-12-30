# Tasks

## 1. Grilling Context Templates and Subcommand

- [x] 1.1 Create `schemas/aihero/templates/{grilling-context.md,aihero-spec.md}` and `src/validate-grilling.mjs` wired to `openspec-aihero validate-grilling`
- [x] 1.2 Add behavioral test `test/03-grilling-context-artifact.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. AI Hero Spec Lives at design.md

- [x] 2.1 Make `validate-grilling --check-spec` read `design.md` and update the grilling template and tests
