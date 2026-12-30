# archive-promote Specification

## Purpose

Promotes accepted unnumbered ADRs to numbered root ADRs and merges `glossary-delta.md` into root `GLOSSARY.md` during OpenSpec archive via a built-in lifecycle trigger.

## Requirements

### Requirement: Accepted unnumbered ADRs are numbered and moved to docs/adr
On archive promotion, `archive-promote.mjs` SHALL assign sequential 4-digit numbers continuing from the highest existing `docs/adr/NNNN-*.md`, move accepted ADRs from `openspec/changes/<id>/adrs/` into `docs/adr/`, and skip ADRs marked `Status: Rejected` or `Status: Deferred`.

#### Scenario: Two accepted ADRs and one rejected ADR
- **WHEN** `docs/adr/0002-existing.md` exists and a change has `adrs/use-kafka.md` (Accepted), `adrs/use-grpc.md` (Accepted), and `adrs/use-soap.md` (Rejected)
- **THEN** `docs/adr/0003-use-grpc.md` and `docs/adr/0004-use-kafka.md` are created, moved out of `adrs/`, and `use-soap.md` is not promoted

### Requirement: Glossary delta merges idempotently into root GLOSSARY.md
On archive promotion, `archive-promote.mjs` SHALL merge terms from `openspec/changes/<id>/glossary-delta.md` into root `GLOSSARY.md` in alphabetical order without duplicating existing terms.

#### Scenario: Merging new and updated terms
- **WHEN** root `GLOSSARY.md` has term `Order` and `glossary-delta.md` adds `Invoice` and updates `Order`
- **THEN** root `GLOSSARY.md` contains both `Invoice` and the updated `Order` sorted alphabetically with no duplicates

### Requirement: Lifecycle trigger passes OpenSpec validation
The `lifecycle:` block in `templates/config.yaml` SHALL pass `openspec lifecycle actions` and `openspec validate --all`.

#### Scenario: Lifecycle config validates cleanly
- **WHEN** a repo uses `templates/config.yaml`
- **THEN** `openspec lifecycle actions` lists `archive-promote` on `change.archive.before` (mode `auto`) and `openspec validate --all` exits 0
