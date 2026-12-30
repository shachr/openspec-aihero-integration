# Proposal: grilling-context-artifact

## Why

AI Hero's `/to-spec` normally synthesizes from ephemeral chat history, which is lost across sessions or re-grills. Persisting `grilling-context.md` inside the change folder makes the interview durable and reproducible as the sole input to `/to-spec`.

## What Changes

- Add `schemas/aihero/templates/grilling-context.md` and `schemas/aihero/templates/aihero-spec.md`.
- Add `scripts/validate-grilling.mjs` to verify `grilling-context.md` exists and is referenced as the sole input to `spec.md`.

## Capabilities

### New Capabilities

- `grilling-context-artifact`: Persists `grilling-context.md` in the change folder as the sole input that produces `spec.md`.

### Modified Capabilities

## Impact

- New templates under `schemas/aihero/templates/` and validator `scripts/validate-grilling.mjs`.
