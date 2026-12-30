# Proposal: contract-grilling-rules

## Why

Agents often skip or silently assume API shapes/SLAs, event payloads, and DB migration/rollout plans during grilling. Enforcing explicit answered contract sections in `grilling-context.md` via `openspec-aihero validate-grilling` prevents silent assumptions.

## What Changes

- Add mandatory `API Shape & SLA`, `Event Shape`, and `DB Schema & Rollout/Migration` sections to `schemas/aihero/templates/grilling-context.md`.
- Extend `src/validate-grilling.mjs` to require all three sections and reject assumption/placeholder markers (`TBD`, `TODO`, `assumed`, etc.).
- Add behavioral CLI test `test/04-contract-grilling-rules.test.mjs`.

- Treat only uppercase `TODO` and `TBD` as placeholders, while detecting assumption markers regardless of case.

## Capabilities

### New Capabilities

- `contract-grilling-rules`: Mandatory explicit contract coverage (API shape/SLA, event shape, DB schema + rollout/migration) enforced by `openspec-aihero validate-grilling`.

### Modified Capabilities

## Impact

- Updated `schemas/aihero/templates/grilling-context.md`, `src/validate-grilling.mjs`, new `test/04-contract-grilling-rules.test.mjs`.
