## Why

PR #42 moved this repository's deferred-work backlog to GitHub Issues, but the `retro` main spec still requires `docs/todo.md` to list every deferred item. Its docs-only change could not include a delta spec, so the recorded requirement contradicts the repository's documentation.

## What Changes

- Modify the `retro` requirement "Deferred work is documented for future agents" so each deferred item becomes a GitHub issue labeled `backlog`, with the six sections and labels described in `docs/todo.md`.
- Specify that `docs/todo.md` remains a pointer to those issues and that items needing an owner decision also receive `deferred-decision`.

- Add supporting requirements for backlog labels, the `docs/todo.md` pointer, and the backlog issue lifecycle, keeping each requirement concise.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `retro`: deferred features and owner follow-ups are recorded as GitHub issues labeled `backlog`.

## Impact

- `openspec/specs/retro/spec.md`, updated when this change is archived.
- No runtime code, stock skills, or vanilla OpenSpec templates change.
