# Proposal: change-set-support

## Why

Oversized proposals bundling multiple independently shippable capabilities should decompose into linked change sets under `openspec/changesets/<slug>` using Addy Osmani's Phase 0 Scope Check criteria and auto-archive once all member changes are archived.

## What Changes

- Add `src/changeset.mjs` (`create`, `check-archive`) wired to `openspec-aihero changeset`.
- Add Phase 0 Scope Check and `x-change-set` instructions to `schemas/aihero/schema.yaml`.
- Add `change.archive.completed` (`mode: auto`) trigger to `presets/aihero.yaml`.
- Add behavioral test `test/08-change-set-support.test.mjs`.

- Use only the change set's folder location to represent whether it is active or archived; store no change-set status.
- Extend `openspec-aihero archive` to run `changeset check-archive` after a successful OpenSpec archive.

- Keep the terminal archive fixture valid when archive preflight checks spec coverage, by writing `design.md` with an empty coverage section for changes that skip specs.

- Make change sets schema-independent: remove the changeset-auto-archive trigger from presets/aihero.yaml, and have setup write a project-level lifecycle block in openspec/config.yaml with a change.archive.completed change-set archive check and a change.apply.before order check that blocks apply when an earlier member is not done.
- Make setup merge that lifecycle idempotently, without duplicate action ids versus the presets.
- Make openspec-aihero archive change-set aware regardless of schema: report progress after archiving, archive the set when the last member is archived, and warn without blocking when a member is archived out of order.

- Suppress the redundant "No completed change sets to archive." archive message when change-set progress is reported.
- List changeset check-order in the openspec-aihero help with a one-line description.

- Remove the "No completed change sets to archive." line entirely. When no change set was archived, the change-set archive action prints nothing.

- Tell agents to check for an existing x-change-set key instead of adding a second copy.

- Reject duplicate change metadata in the project-level before-archive check for every schema.

- Refuse changeset create with --replace-change when the named active change does not exist, before writing anything.
- Make setup refresh lifecycle instructions without adding blank lines, and keep repeated setup runs byte-stable.

## Capabilities

### New Capabilities

- `change-set-support`: Creates and links multi-change sets via `openspec-aihero changeset create` and auto-archives them via `presets/aihero.yaml` `change.archive.completed`.

### Modified Capabilities

## Impact

- New `src/changeset.mjs`, updated `schemas/aihero/schema.yaml` and `presets/aihero.yaml`, new `test/08-change-set-support.test.mjs`.

- Make changeset check-archive print a readable progress line unless --json is passed, and tell the changeset-check-archive lifecycle instruction to relay that line.
- Check archive order before archive. If an earlier member is still unarchived, warn and ask for confirmation. --yes continues. A non-interactive run without --yes aborts with nothing changed.
- Add project-level change.archive.before action changeset-check-archive-order, and remove the post-archive out-of-order warning.

- On a TTY, fold the out-of-order archive warning and the usual archive confirmation into one prompt. Print the order warning above the usual question, so one y continues and n cancels with nothing changed.
- When changeset check-archive-order reports an earlier unarchived member, end its message with "Confirm with the user before archiving." and still exit 0.
