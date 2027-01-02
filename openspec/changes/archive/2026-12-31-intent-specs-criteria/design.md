## Problem Statement

Custom instructions and templates drifted from OpenSpec 2.5.0 vanilla text, added fixed contract and intent ceremony, and duplicated review checks in `openspec-aihero review-gate`.

## Solution

Restore OpenSpec 2.5.0 vanilla proposal, specs, and tasks text verbatim, adopt Hyrum's Law observable-contracts grilling with `## Session log` only, use AI Hero's `to-spec` template verbatim for `design.md`, check ticket coverage of delta-spec requirements structurally, remove `review-gate`, and warn on vanilla drift in `doctor`.

## User Stories

1. As an agent, I want OpenSpec 2.5.0 vanilla proposal and specs guidance verbatim so that scenarios and proposals follow standard OpenSpec rules.
2. As a developer, I want grilling to focus on touched contracts and record a single `## Session log` without redundant ceremony.
3. As a maintainer, I want `npm test` and `openspec-aihero doctor` to flag vanilla OpenSpec drift automatically.

## Implementation Decisions

- Keep vanilla instructions and templates verbatim across `aihero`, `bugfix`, and `docs-only` and track SHA-256 hashes in `schemas/vanilla-source.json`.
- Validate `## Session log`, case-sensitive `TBD`/`TODO`, glossary-delta, and unnumbered ADRs in `validate-grilling`, removing `src/check-proposal-intent.mjs`.
- Validate `design.md` to-spec headings (requiring at least one user story) in `check-spec-coverage`, and make ticket coverage of delta-spec requirements an agentic check in the `tickets` instruction (keeping stock AI Hero ticket template).
- Remove `src/review-gate.mjs`, its CLI entry, its tests, and its preset wiring, replacing `change.apply.completed` with `verify-and-retro`.
- Add a non-fatal `vanilla-drift` warning check to `src/doctor.mjs`.

## Testing Decisions

- Isolated `npm test` covering vanilla copies and hashes, `doctor` vanilla-drift, `validate-grilling` Session log and structural checks, `check-spec-coverage` design headings and ticket coverage, removal of `review-gate`, and out-of-order archive messaging.
- Strict OpenSpec validation via `npx openspec validate --all --strict`.

## Out of Scope

- Split workflow redesign (deferred to slice 20).
- Editing vendored AI Hero skills, `AGENTS.md`, or `CLAUDE.md`.
- Changing `--yes` archive behavior.

## Further Notes

Decisions not settled by the brief are documented in PR #21's Decisions section for user confirmation.
