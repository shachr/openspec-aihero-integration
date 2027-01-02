## Why

Dogfood run 15 found three defects in the slice 20 split workflow. `changeset create --replace-change` and `changeset update --split` deleted the original immediately even when it held grilling-context.md, ADRs, or a glossary delta, before those items were moved into the children. `check-split` then failed with "Original change not found" unless `--commit` was passed. The Children table showed "—" for responsibilities unless a plan supplied them.

## What Changes

- A split keeps the original whenever it holds anything beyond `.openspec.yaml` and `proposal.md`. A proposal-end original with only those files is still deleted right away.
- New `openspec-aihero changeset finalize-split --original <id> [--children <a,b>]` runs check-split and deletes a kept original only when it passes.
- `check-split` without `--commit` reads a deleted original from the pre-split commit recorded in Split history.
- A split (`create --replace-change` or `update --split`) requires a `--plan` JSON that gives every child a non-empty responsibility, and fails naming any child without one.
- The `aihero` schema split steps and README describe this order.

## Capabilities

### New Capabilities

### Modified Capabilities
- `change-set-support`: Kept originals, finalize-split, Split history default for check-split, and required child responsibilities.
- `dynamic-changeset-updates`: Schema describes keeping a source with other artifacts until finalize-split; replace-change removes the original immediately only when it has nothing to move.

## Impact

- `src/changeset.mjs`, `src/cli.mjs`, `schemas/aihero/schema.yaml`, `README.md`
- `test/08-change-set-support.test.mjs`, `test/09-dynamic-changeset-updates.test.mjs`, `test/20-split-workflow.test.mjs`
