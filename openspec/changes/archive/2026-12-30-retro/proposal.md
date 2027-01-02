# Proposal: retro

## Why

After OpenSpec verify passes, an aihero change should run the vendored retro skill and record proposals without changing the harness in the feature change.

## What Changes

- Tell the review gate instructions to run /retro after verify passes and write findings to openspec/changes/<id>/retro.md from a new template.
- Findings are proposals only. Each approved finding becomes its own OpenSpec change.
- archive-promote, as a before-archive lifecycle action, reminds without blocking, when an aihero change has no retro.md. bugfix and docs-only skip the reminder.
- Add a README row for the structural reminder and the agentic retro findings.

- Run retro on the current session, record the sources read, define the finding format, and read writing-for-agents directly when it cannot be invoked.

- Document all deferred features and owner follow-ups in docs/todo.md and link that document from README.md.

## Capabilities

### New Capabilities

- `retro`: Retro proposals after verify for aihero changes, with a non-blocking archive reminder.

### Modified Capabilities

## Impact

- schemas/aihero, presets/aihero.yaml, archive preflight, archive-promote, README, tests.
