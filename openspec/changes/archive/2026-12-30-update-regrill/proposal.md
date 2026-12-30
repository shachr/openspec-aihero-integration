# Proposal: update-regrill

## Why

Mid-change updates via `openspec-update-change` must augment `grilling-context.md`, remove stale `design.md`, and re-run `/to-spec` so `design.md` never drifts from the persisted grilling interview.

## What Changes

- Add `src/update-regrill.mjs` wired to `openspec-aihero update-regrill`.
- Document the `openspec-update-change` re-grill procedure in `schemas/aihero/schema.yaml`.
- Add behavioral test `test/10-update-regrill.test.mjs`.
- Use git as the record of tickets before an update: refuse `update-regrill` outside a git repository or when the tickets have uncommitted changes, and add `openspec-aihero check-tickets --repo . --change <id> [--base <ref>]`, comparing against `HEAD` by default, with the ticket update rules in the schema's update path.

- Run git from ticket checks with an argument array and `shell: false`.

- Make the schema update instructions say to update the delta specs, not only regenerate design.md and tickets.

## Capabilities

### New Capabilities

- `update-regrill`: Augments `grilling-context.md`, deletes stale `design.md`, and re-opens `design` via `openspec-aihero update-regrill`.

### Modified Capabilities

## Impact

- New `src/update-regrill.mjs`, updated `src/cli.mjs` and `schemas/aihero/schema.yaml`, new `test/10-update-regrill.test.mjs`.

## Ticket update rules

AI Hero's `/to-tickets` has no rerun mode, so updates follow nearby AI Hero precedent: wayfinder closes a ticket that turns out to be out of scope and leaves a one-line reason, and teach learning records and ea claims are marked `superseded` rather than deleted. Done tickets stay frozen; obsolete not-started tickets are superseded, not deleted; new tickets continue numbering; in-progress tickets need the user's decision.
