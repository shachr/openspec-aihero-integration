## Problem Statement

The `retro` main spec requires `docs/todo.md` to list deferred features and owner follow-ups. Since PR #42, those items are GitHub issues and the file is only a pointer.

## Solution

Record a MODIFIED delta for "Deferred work is documented for future agents", plus ADDED requirements for labels, the pointer document, and issue lifecycle, and archive this change so OpenSpec updates `openspec/specs/retro/spec.md`. Separate requirements keep each one under OpenSpec's recommended length.

## User Stories

1. As a contributor or agent, I want the main spec to describe the same deferred-work process as `AGENTS.md`, `README.md`, and `docs/todo.md`, so I record deferred work in the right place.

## Implementation Decisions

- Use the `aihero` preset, as previous spec-changing changes did, because it supports delta specs.
- Keep the existing requirement name so the delta replaces it, and keep the requirement in `retro`, where it was originally recorded.
- Base the labels and six sections on the current `docs/todo.md` pointer.
- Leave archived changes unchanged as historical records.
- Do not add network checks to the test suite; existing tests check the pointer's structure offline.

## Testing Decisions

- Validate the change before archiving with `./node_modules/.bin/openspec validate --all --strict`.
- After archiving, compare `openspec/specs/retro/spec.md` with its previous version to confirm only the intended requirement changed and matches the delta.
- Search current code, skills, presets, schemas, and documentation for remaining instructions to write deferred items to `docs/todo.md`.
- Run plain `npm test` and strict validation after archiving.

## Out of Scope

- Changing runtime behavior or imposing GitHub Issues on repositories that install this integration.
- Editing stock skills or vanilla OpenSpec templates.
- Rewriting historical archived changes.
