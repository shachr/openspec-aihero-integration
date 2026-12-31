# Proposal: archive-promote

## Why

Accepted unnumbered ADRs and `glossary-delta.md` inside `openspec/changes/<id>/` must be promoted to root `docs/adr/NNNN-<slug>.md` and `GLOSSARY.md` on archive via the `aihero` preset's `change.archive.before` lifecycle trigger calling `openspec-aihero archive-promote`.

## What Changes

- Add `src/archive-promote.mjs` and wire `openspec-aihero archive-promote` into the global CLI.
- Add `change.archive.before` (`mode: auto`) lifecycle trigger in `presets/aihero.yaml`.
- Add behavioral test `test/07-archive-promote.test.mjs`.

- Add `openspec-aihero archive --change <id> [--yes]` as the human terminal command that runs archive.before lifecycle actions and then archives the change with OpenSpec.

- Add an auto `change.apply.before` lifecycle action that runs `openspec-aihero check-layout` and the golden-path fit check before implementation.
- Run `check-layout` in the `openspec-aihero archive` preflight, before any promotion or archive.

- Make `openspec-aihero archive` all-or-nothing: snapshot the ADRs and `GLOSSARY.md` that archive-promote touches and restore them if `openspec archive` fails or aborts.

- Run `check-spec-coverage` in the auto `change.apply.before` preflight and in the archive preflight for aihero changes.

- Run OpenSpec from the terminal archive wrapper through the shared Windows-aware command resolver with `shell: false`.

- Restore promoted ADRs and glossary files when promotion or OpenSpec archive throws an exception.

- Put the archive rollback note on its own line, separate from the OpenSpec output.

- Remove the retired automatic golden-path fit command from the aihero apply preflight. The aihero preflight keeps the structural layout and spec-coverage checks; bugfix and docs-only presets tell the agent to judge golden-path fit.

- Replace the glossary merge with an in-place structural merge of glossary-delta.md into the root GLOSSARY.md in the AI Hero format. ADDED inserts under ## Language or a named subheading, MODIFIED replaces only that term block, REMOVED deletes the block, and RENAMED changes the term header. Every other byte stays unchanged. If there is no root GLOSSARY.md, create one in the AI Hero shape.
- Fail all-or-nothing when an ADDED term exists, a MODIFIED, REMOVED, or RENAMED-from term is missing, a RENAMED-to term collides, the delta has content but no operations, or GLOSSARY-MAP.md exists. Check the glossary delta structurally in the archive preflight.
- Tell the archive instruction to fill the description of a newly created glossary, and leave glossary membership and bold cross-reference updates after a rename to the agent.

- Name duplicate metadata keys and the metadata file when archive reports an unreadable preset.

- Check for duplicate change metadata keys first in archive-promote, before promoting anything.

## Capabilities

### New Capabilities

- `archive-promote`: Promotes accepted unnumbered ADRs and merges `glossary-delta.md` into root docs via `openspec-aihero archive-promote` wired to `presets/aihero.yaml` `change.archive.before`.

### Modified Capabilities

## Impact

- New `src/archive-promote.mjs`, updated `presets/aihero.yaml`, new `test/07-archive-promote.test.mjs`.
