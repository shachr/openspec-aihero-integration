## Why

When a change requires architecture the codebase does not already have (such as a new component, infrastructure, cross-cutting layer, or changed data/flow boundary), jumping straight into technical contract details can lock in an architecture the owner never chose. Conversely, forcing architecture options on every change adds noise and extra questions when the existing architecture already fits.

## What Changes

- Add gated **Architecture alignment** guidance to the `grilling` artifact instruction in `schemas/aihero/schema.yaml`:
  - State the default shape and its reason: settle architecture-deciding observable behavior before technical contract details, while letting the agent skip, merge, or reorder whenever practical needs dictate (no rigid numbered workflow or per-step checklists).
  - Gate architecture options by intent: if the change can reuse the existing architecture, state which existing component or pattern it reuses in one line and move on without showing alternatives; only when the existing architecture cannot satisfy the agreed behavior or a genuine constraint from the proposal, the code, or the owner's own words (not merely the owner saying yes to an agent recommendation), present 2–3 grounded approaches with concrete trade-offs and a recommendation and let the owner pick before asking dependent design-contract questions.
  - Record the architecture decision in `grilling-context.md` (either the one-line reuse grounding, or the chosen approach plus rejected alternatives with one-line reasons) so `design.md` can use it.
- Add structural tests in `test/05-schema-stages.test.mjs` verifying the grilling instruction carries the gated architecture-alignment guidance without a deterministic checklist, rigid numbered steps, or the deferred scope guard.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contract-grilling-rules`: grilling aligns on architecture before dependent design-contract questions only when existing architecture cannot be reused, adapts its flow to practical needs, and records the architecture decision in `grilling-context.md`.

## Impact

- `schemas/aihero/schema.yaml` (grilling artifact instruction only; vanilla OpenSpec text and vendored stock skills remain untouched).
- `test/05-schema-stages.test.mjs` (structural assertions).
- `openspec/specs/contract-grilling-rules/spec.md` (updated when archived).
