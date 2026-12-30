# Proposal: contract-grilling-rules

## Why

Agents frequently skip or silently assume API shapes/SLAs, event payloads, and database migration/rollout plans during design interviews, causing costly rework during implementation. Making contract coverage explicit, versioned, and deterministically validated prevents silent assumptions.

## What Changes

- Add mandatory contract sections (`API Shape & SLA`, `Event Shape`, `DB Schema & Rollout/Migration`) to `schemas/aihero/templates/grilling-context.md`.
- Extend `scripts/validate-grilling.mjs` to fail whenever any mandatory contract section is missing, empty, or contains assumption/placeholder text (`TBD`, `TODO`, `assumed`, etc.).

## Capabilities

### New Capabilities

- `contract-grilling-rules`: Enforces explicit, answered contract coverage for API shape/SLA, event shape, and DB schema + rollout/migration with no silent assumptions.

### Modified Capabilities

## Impact

- Updates `schemas/aihero/templates/grilling-context.md` and `scripts/validate-grilling.mjs`.
