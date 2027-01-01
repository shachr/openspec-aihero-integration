# Proposal

## Why

Dogfood run 14 and a stage-by-stage review showed that custom schema instructions had replaced OpenSpec 2.5.0 vanilla guidance, introduced redundant intent/contract ceremony, and left `openspec-aihero review-gate` overlapping with stock `code-review` and `openspec-verify-change`.

## What Changes

- Restore OpenSpec 2.5.0 vanilla proposal, specs, and tasks instructions and templates verbatim across `aihero`, `bugfix`, and `docs-only`, keeping only focused integration additions.
- Remove Confirmed Intent, the five mandatory contract headings, and `src/check-proposal-intent.mjs`.
- Replace grilling with the Hyrum's Law observable-contracts instruction, `## Session log` only, inline glossary delta skeleton, and a second Phase 0 scope check at the end of grilling.
- Use AI Hero's `to-spec` template verbatim for `design.md` (no Source line, no OpenSpec coverage section), check `design.md` headings structurally, and make ticket coverage of delta-spec requirements an agentic check in the `tickets` instruction (stock AI Hero ticket template).
- Remove `openspec-aihero review-gate`, drop adversarial-review and non-binding wording, run stock `code-review` then `openspec-verify-change` then `/retro`.
- Stop suggesting `--yes` in the non-interactive out-of-order archive message.
- Record vanilla OpenSpec hashes in `schemas/vanilla-source.json` with both an `npm test` drift check and a `doctor` warning.

## Capabilities

### New Capabilities

### Modified Capabilities
- `archive-promote`: Update non-interactive out-of-order archive message not to suggest `--yes`.
- `contract-grilling-rules`: Validate `## Session log`, case-sensitive TBD/TODO, glossary-delta, and unnumbered ADRs; remove five-contract and Confirmed Intent checks.
- `review-gate`: Remove `openspec-aihero review-gate` command and lifecycle wiring.
- `schema-stages`: Restore vanilla proposal/specs/tasks guidance and templates, adopt verbatim to-spec `design.md`, check ticket spec coverage, run stock `code-review` + `openspec-verify-change` + `/retro`, and warn on vanilla drift in `doctor`.

## Impact

- `schemas/aihero/`, `schemas/bugfix/`, `schemas/docs-only/`, `schemas/vanilla-source.json`, `presets/aihero.yaml`
- `src/validate-grilling.mjs`, `src/check-spec-coverage.mjs`, `src/archive.mjs`, `src/doctor.mjs`, `src/cli.mjs`
- Deleted `src/check-proposal-intent.mjs`, `src/review-gate.mjs`, `schemas/aihero/templates/glossary-delta.md`, `test/11-review-gate.test.mjs`
