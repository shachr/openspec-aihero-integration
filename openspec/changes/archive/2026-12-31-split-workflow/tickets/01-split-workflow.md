# Ticket 01: Implement 7-step split workflow, rich change-set README, parallel build order, and check-split

**What to build:**
- Update `src/changeset.mjs` to write `## Purpose`, `## Out of scope`, `## Children`, parallel-aware `## Build order`, and `## Split history` in `README.md` and `changeset.json`.
- Update `checkChangeSetOrder` and `checkArchiveOrder` to respect parallel steps in `buildOrder`.
- Refuse nested change sets in `createChangeSet` when `replaceChange` already belongs to a change set.
- Implement `checkSplitAllocation` and wire `changeset check-split` plus `--purpose`, `--out-of-scope`, `--plan`, `--original`, `--children`, `--commit` in `src/cli.mjs`.
- Document the 7-step split workflow in `schemas/aihero/schema.yaml` (`proposal` and `grilling`) and `README.md`.
- Add `test/20-split-workflow.test.mjs` and update `test/08` / `test/09`.

**Blocked by:** None
**Status:** Done

## Acceptance Criteria
- [x] `changeset create` / `update` write `## Purpose`, `## Out of scope`, `## Children`, parallel `## Build order`, and `## Split history` (no shared-decisions section)
- [x] `check-order` and `check-archive-order` allow parallel siblings in the same step while blocking later steps on earlier steps
- [x] `changeset create --replace-change` refuses nested change sets and points to `changeset update --slug <existing> --split`
- [x] `changeset check-split` verifies every ADR, glossary term, and settled grilling context is allocated to exactly one child, and passes proposal-end splits cleanly
- [x] `aihero` proposal and grilling instructions include the 7-step split workflow
- [x] Isolated test suite (141/141) and `openspec validate --all --strict` pass
