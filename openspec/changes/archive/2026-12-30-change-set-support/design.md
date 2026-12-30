# Design: change-set-support

## Context

Oversized proposals can bundle independently shippable capabilities. They are split into linked changes.

## Decision

A change set lives under `openspec/changesets/<slug>` while active and under `openspec/changesets/archive/<slug>` when every member is archived. Folder location is the state. No status field is stored.

Member changes link to the set with `x-change-set`. The auto `change.archive.completed` action checks whether a set can move to the archive folder. `openspec-aihero archive` runs that check after a successful OpenSpec archive.

## Alternatives rejected

- A status field on the change set: it can disagree with the folder location.
- Keeping completed sets in the active folder: active and archived sets would be harder to distinguish.

## Consequences

Tools decide whether a set is active by where its folder is. Archive completion can move a finished set without a separate status update.
