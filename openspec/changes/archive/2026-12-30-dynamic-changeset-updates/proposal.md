# Proposal: dynamic-changeset-updates

## Why

Active change sets evolve as individual proposals are written. `openspec-aihero changeset update` keeps both the change-set index and every affected change's `x-change-set` metadata in sync until the change set is archived.

## What Changes

- Extend `src/changeset.mjs` and `openspec-aihero changeset update` with `--add`, `--remove`, `--reorder`, and `--split` plus archived-set edit protection.
- Add end-of-proposal check to `schemas/aihero/schema.yaml`.
- Add behavioral test `test/09-dynamic-changeset-updates.test.mjs`.

- Clean up the source change after `changeset update --split` when it is an empty stub, and retain and warn about sources that contain further artifacts.

- On split, preserve the source change folder in a git commit, remove it only after that commit, and record its path and full commit sha in the change set README as a historical origin that is not an active artifact. Split stages only the paths it touches and fails clearly when git is unavailable.

- Validate every requested add, remove, split, and reorder before writing, so a bad combined update changes nothing and makes no commits.

- Run git from change-set commands with an argument array and `shell: false`.

- Make `changeset create --replace-change` preserve the original change with the same two commits as split, and record the origin sha in the change set README.
- Replace the stale aihero schema line that says split retains sources with other artifacts.

- Before changeset create --replace-change or changeset update --split writes anything, require a git repository and successful git var GIT_AUTHOR_IDENT and git var GIT_COMMITTER_IDENT. If a later commit fails, remove every file and folder the command created, restore the source, undo commits the command made, and exit non-zero so a retry can succeed after git is fixed.

## Capabilities

### New Capabilities

- `dynamic-changeset-updates`: Editable active change sets via `openspec-aihero changeset update` keeping index and `x-change-set` synchronized.

### Modified Capabilities

## Impact

- Updated `src/changeset.mjs`, `src/cli.mjs`, `schemas/aihero/schema.yaml`, new `test/09-dynamic-changeset-updates.test.mjs`.
