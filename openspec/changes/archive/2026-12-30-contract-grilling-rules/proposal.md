# Proposal: contract-grilling-rules

## Why

Agents often skip or silently assume API shapes/SLAs, event payloads, and DB migration/rollout plans during grilling. Explicit user-confirmed contract sections in grilling-context.md prevent silent assumptions.

## What Changes

- Add mandatory API Shape & SLA, Event Shape, and DB Schema & Rollout/Migration sections to schemas/aihero/templates/grilling-context.md.
- Extend src/validate-grilling.mjs to require all three sections to exist and be non-empty, and to reject only literal template leftovers: case-sensitive TBD and TODO, and the marker <explicit answer.
- Remove natural-language pattern matching for assumptions and unresolved decisions. The grilling template instructs the agent to explicitly confirm each contract section with the user or mark it N/A — confirmed with user: <reason>, with no unconfirmed assumptions.
- Add behavioral CLI test test/04-contract-grilling-rules.test.mjs.

## Capabilities

### New Capabilities

- contract-grilling-rules: Mandatory explicit contract coverage (API shape/SLA, event shape, DB schema + rollout/migration), with structural validation by openspec-aihero validate-grilling and confirmation judgment by the agent.

### Modified Capabilities

## Impact

- Updated schemas/aihero/templates/grilling-context.md, src/validate-grilling.mjs, test/04-contract-grilling-rules.test.mjs.
