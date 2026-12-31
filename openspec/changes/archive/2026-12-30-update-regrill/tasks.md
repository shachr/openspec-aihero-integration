# Tasks

## 1. Update Re-Grill Subcommand

- [x] 1.1 Implement `src/update-regrill.mjs`, wire `openspec-aihero update-regrill`, and update `schemas/aihero/schema.yaml`
- [x] 1.2 Add behavioral test `test/10-update-regrill.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Dogfood Fixes

- [x] 2.1 Use git rather than a separate ticket copy as the baseline for update-regrill and check-tickets
- [x] 2.2 Document --base in the schema update path and test dirty, untracked, non-git, and explicit-base cases in real git repositories

## 3. AI Hero Spec Lives at design.md

- [x] 3.1 Make update-regrill delete stale `design.md` and update the schema update instructions and tests

## 4. Windows Process Invocation

- [x] 4.1 Move this slice's Windows process invocation into this slice and run the tests

## 5. Delta Spec Update Instruction

- [x] 5.1 Mention updating the delta specs in the schema update instructions
- [x] 5.2 Add a behavioral test that the update instructions mention the delta specs
