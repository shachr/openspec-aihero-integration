# Proposal: schema-stages

## Why

OpenSpec's default `spec-driven` schema (`proposal → specs → design → tasks`) does not model AI Hero's grilling interview, persisted `grilling-context.md`, `/to-spec`, `/to-tickets`, or `/implement-spec` apply workflow. All AI Hero overrides must live inside the custom OpenSpec schema's `instruction` fields so upstream AI Hero skills stay completely unmodified.

## What Changes

- Create the custom `aihero` OpenSpec schema (`schemas/aihero/schema.yaml`) with ordered stages: `proposal → grilling → specs → to-spec → tasks`.
- Put all AI Hero overrides directly inside the schema artifact and `apply` `instruction` fields:
  - Single `grilling` stage writing `grilling-context.md`, `glossary-delta.md`, and unnumbered `adrs/*.md` inside `openspec/changes/<id>/` with mandatory contract rules.
  - `to-spec` stage using `grilling-context.md` as sole input to produce root `spec.md`.
  - `tasks` stage synthesizing `/to-tickets` into OpenSpec `tasks.md` checkboxes while keeping grouping and `Blocked by:` metadata.
  - `apply` calling `/implement-spec` with a strict draft-PR-only override (never opens a regular PR, never marks a draft PR ready for review, explicitly overriding step 8).
- Add missing schema templates (`proposal.md`, `spec.md`, `tasks.md`).

## Capabilities

### New Capabilities

- `schema-stages`: Custom `aihero` OpenSpec schema ordering `proposal → grilling → specs → to-spec → tasks` and `apply` with all AI Hero path, format, and draft-PR overrides self-contained in schema instructions.

### Modified Capabilities

## Impact

- New `schemas/aihero/schema.yaml` and templates under `schemas/aihero/templates/`.
