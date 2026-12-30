# Grilling Context

<!-- Persisted output of AI Hero grilling for this OpenSpec change.
     This file is the SOLE input to /to-spec (spec.md).
     Mandatory contract rules: you MUST explicitly ask the user about API Shape & SLA,
     Event Shape, and DB Schema & Rollout/Migration. Never assume or leave TBD.
     If a surface truly does not apply, record "N/A — confirmed with user: <reason>". -->

## Change Summary

- **Change ID**: <change-id>
- **Proposal**: `proposal.md`

## Interview Q&A and Decisions

- **Q**: <question>
  **A**: <explicit answer from user>

## API Shape & SLA

<!-- Mandatory: request/response shapes, status codes, auth, error format, latency/throughput/availability SLA. Never assume. -->

- **Q**: What are the API endpoints, request/response shapes, error contract, and SLA targets?
  **A**: <explicit answer or "N/A — confirmed with user: <reason>">

## Event Shape

<!-- Mandatory: emitted/consumed event names, payload schemas, ordering/idempotency, versioning/dead-letter handling. Never assume. -->

- **Q**: What events are produced or consumed, with what payload schema and delivery guarantees?
  **A**: <explicit answer or "N/A — confirmed with user: <reason>">

## DB Schema & Rollout/Migration

<!-- Mandatory: table/column/index changes, backfill, zero-downtime expand-contract migration, rollback plan. Never assume. -->

- **Q**: What database schema changes, migrations, backfills, and rollback steps are required?
  **A**: <explicit answer or "N/A — confirmed with user: <reason>">

## Testing Seams

- <highest-level seam(s) agreed with the user>

## Domain Artifacts Produced

- Glossary delta: `glossary-delta.md` (or none)
- Unnumbered ADRs: `adrs/<slug>.md` (or none)
