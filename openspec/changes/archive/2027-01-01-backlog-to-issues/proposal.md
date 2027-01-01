## Why

The deferred-work backlog was stored in `docs/todo.md`, so new entries landed only when their pull request merged and several entries lived on unmerged branches. The owner approved moving the backlog to GitHub Issues, where entries are visible immediately and can be linked from pull requests.

## What Changes

- Move the 18 entries of `docs/todo.md` from commit `5879e65` into GitHub Issues #24–#41.
- Replace the contents of `docs/todo.md` with a pointer to the GitHub Issues labeled `backlog`, label meanings, the existing repository invariants, and guidance for writing new issues. Keep the file so existing links resolve.
- Update contributor guidance in `AGENTS.md`, `README.md`, and `docs/dogfooding.md` to record deferred work by opening a GitHub issue labeled `backlog`.
- Redirect links to individual entries in `AGENTS.md`, `README.md`, `docs/capability-map.md`, and `docs/dogfooding.md` to the corresponding issues.
- Update the documentation test in `test/13-retro.test.mjs`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None.

## Impact

Documentation and its documentation test only. No runtime behavior changes. The local markdown tracker used for tickets inside a change is unaffected. Stock skills and vanilla OpenSpec templates remain unchanged.

The current `retro` main spec still describes the previous `docs/todo.md` format. This docs-only change leaves that requirement and archived changes untouched; updating the requirement would need a separate OpenSpec change with a delta spec.
