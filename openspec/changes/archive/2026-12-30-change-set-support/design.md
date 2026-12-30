# Design: change-set-support

## Context

Oversized proposals can bundle independently shippable capabilities. They are split into linked changes.

## Decision

A change set lives under `openspec/changesets/<slug>` while active and under `openspec/changesets/archive/<slug>` when every member is archived. Folder location is the state. No status field is stored.

Member changes link to the set with `x-change-set`. The project-level lifecycle written by setup declares an auto `change.archive.completed` action that checks whether a set can move to the archive folder, so the check applies to every schema. The same project lifecycle declares an auto `change.apply.before` action that blocks apply while an earlier member is not done. `openspec-aihero archive` runs that check after a successful OpenSpec archive and reports change-set progress, including a non-blocking warning when a member is archived out of order.

When archive reports change-set progress, it clears the redundant no-completed-change-sets message and keeps that lifecycle step in the results. That message remains only when the archived change is not in any set and nothing was archived. CLI help lists changeset check-order on its own line with a short description.

## Alternatives rejected

- A status field on the change set: it can disagree with the folder location.
- Keeping completed sets in the active folder: active and archived sets would be harder to distinguish.

## Consequences

Tools decide whether a set is active by where its folder is. Archive completion can move a finished set without a separate status update.

## Archive order confirmation

changeset check-archive prints readable progress unless --json is passed. Before archive, the preflight checks whether an earlier member is still unarchived. If so, it warns and asks for confirmation. --yes continues, and a non-interactive run without --yes aborts with nothing changed. Setup writes changeset-check-archive-order on change.archive.before so the agent can run that structural check and confirm with the user. The post-archive out-of-order warning is removed. The check is a confirmation, not a block.

On a TTY, the out-of-order warning is printed above the usual archive question, and that one answer decides whether archive continues. The check-archive-order message ends by asking the agent to confirm with the user, and the command still exits 0.

## Change-set metadata instruction

changeset create writes x-change-set to each member. The proposal instruction therefore tells the agent to make sure the key exists rather than telling the agent to set it, and warns against a second copy.

## Duplicate metadata check for every schema

archive-promote runs only for aihero. Setup writes changeset-check-archive-order as a project-level change.archive.before action for every preset. changeset check-archive-order therefore runs the shared duplicate-key check first. Existing projects receive the command behavior immediately, and rerunning setup refreshes the stored instruction. Out-of-order results without duplicate keys remain non-blocking and still exit 0.

## Missing replacement change

createChangeSet checks --replace-change before creating the change set or writing child metadata. The target must be a direct child directory of openspec/changes/, excluding the archive directory itself. An archived change is not an active replacement target. Omitting --replace-change keeps the existing behavior.

## Byte-stable setup refresh

Setup previously reserialized openspec/config.yaml on every run, including when the preset entry was already current. On a config created by setup, this changed the inline preset list into a block list on the second run. Setup now leaves the file untouched when the preset entry is already current. When it only refreshes existing managed actions, it replaces those action blocks in the original text, preserving surrounding spacing, comments and line endings. The written instruction has no trailing newline, so its block does not gain a trailing blank line. Other lifecycle additions retain the existing document writer, with normalized instruction nodes.
