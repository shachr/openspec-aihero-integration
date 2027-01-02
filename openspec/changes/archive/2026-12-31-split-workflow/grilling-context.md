# Grilling Context

## Session log

### Round 1 — Change-set README & JSON shape
- **Question**: What sections should `openspec/changesets/<slug>/README.md` contain, and should it hold shared decisions?
- **Decision**: Include `## Purpose`, `## Out of scope`, `## Children` (table with Change, Responsibility, Depends on), `## Build order` (supporting parallel steps), and `## Split history` (table with Date, Split change, Commit before split, Children). No shared-decisions section — every decision belongs to one child.
- **Recommended**: Approved directly by the user in the Part G brief on 2026-12-31.

### Round 2 — Parallel build steps & flat nested splits
- **Question**: How should `check-order` and `check-archive-order` handle parallel steps, and how should nested splits behave?
- **Decision**: Each entry in `buildOrder` is a step array of one or more change ids; members in earlier steps block later steps, while siblings in the same step do not block each other. `changeset create --replace-change <id>` refuses if `<id>` already has `x-change-set`, directing the user to `changeset update --slug <existing> --split <id>:<a,b>` so change sets remain flat.
- **Recommended**: Flat change sets with parallel build steps (approved in Part G brief).

### Round 3 — Mechanical split-allocation verification (`changeset check-split`)
- **Question**: What should `openspec-aihero changeset check-split` verify?
- **Decision**: Check structural allocation: every ADR file under `adrs/` and every glossary term parsed by `parseGlossaryDelta` from the original must appear in exactly one child (0 = unallocated, >1 = duplicated). If the original has a settled `grilling-context.md`, every child must have a non-empty `grilling-context.md`. If the original has no grilling/ADRs/glossary (proposal-end split), `check-split` passes cleanly.
- **Recommended**: Structural allocation check without brittle free-text decision parsing; flagged in PR decisions for user confirmation.

### Round 4 — Shared understanding confirmation
- **Summary**: `changeset.mjs`, `cli.mjs`, and `schemas/aihero/schema.yaml` implement the Part G 7-step split workflow, rich README/JSON shape, parallel build order, flat nested-split enforcement, and `check-split`, verified by `test/20-split-workflow.test.mjs` and updated `test/08` / `test/09`.
- **Confirmed**: Yes — ready for specs, design, and ticket.
