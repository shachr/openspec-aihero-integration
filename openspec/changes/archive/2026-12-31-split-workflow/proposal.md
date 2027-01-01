## Why

Splitting an oversized change currently produces a bare change-set README (changes list + Origins) without documenting the whole-set purpose, out-of-scope boundaries, per-child responsibilities, or parallel build steps, and provides no mechanical check that every ADR, glossary term, and grilling decision from the original change was assigned to exactly one child before the original is removed. Nested splits also need to be prevented so change sets stay flat.

## What Changes

- Update `openspec/changesets/<slug>/README.md` and `changeset.json` to record `## Purpose`, `## Out of scope`, `## Children` table (Change | Responsibility | Depends on), parallel-aware `## Build order`, and `## Split history` table (replacing `## Origins`, with no shared-decisions section).
- Make `changeset check-order` and `changeset check-archive-order` respect parallel steps in `buildOrder` (siblings in the same step do not block each other; members in earlier steps block later steps).
- Enforce flat change sets: `changeset create --replace-change <id>` refuses when `<id>` already belongs to a change set, pointing to `changeset update --slug <existing> --split <id>:<a,b>`.
- Add `openspec-aihero changeset check-split --original <id> --children <a,b> [--commit <sha>]` to verify every ADR file, glossary term, and settled grilling context from the original is allocated to exactly one child (passing cleanly when splitting at proposal end before grilling).
- Add the 7-step split workflow (Steps 0–6) to the `aihero` schema's `proposal` and `grilling` instructions.

## Capabilities

### New Capabilities

### Modified Capabilities
- `change-set-support`: Rich change-set README/JSON shape, parallel build-order enforcement, flat nested-split refusal, and `changeset check-split`.
- `dynamic-changeset-updates`: 7-step split workflow in `aihero` proposal and grilling instructions and `Split history` recording on `changeset update --split`.

## Impact

- `src/changeset.mjs`, `src/cli.mjs`, `schemas/aihero/schema.yaml`, `README.md`
- `test/08-change-set-support.test.mjs`, `test/09-dynamic-changeset-updates.test.mjs`, `test/20-split-workflow.test.mjs`
