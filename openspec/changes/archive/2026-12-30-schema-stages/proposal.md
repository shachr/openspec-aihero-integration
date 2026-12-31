# Proposal: schema-stages

## Why

The `aihero` preset needs a custom OpenSpec schema (`proposal → grilling → specs → to-spec → tickets` + `apply`) whose artifact and `apply` `instruction` fields carry all AI Hero overrides without modifying upstream AI Hero skills or spreading overrides into `config.yaml`.

## What Changes

- Add `schemas/aihero/schema.yaml` and templates (`proposal.md`, `spec.md`, `ticket.md`), invoking `openspec-aihero <cmd>` with minimum CLI version >= 0.1.0 and `openspec-aihero doctor` fallback.
- Update `presets/aihero.yaml` to use `schema: aihero`.
- Add behavioral test `test/05-schema-stages.test.mjs` verifying real OpenSpec 2.5.0 preset resolution, stage ordering, and enriched `grilling`/`apply` instructions.

- Require `openspec-aihero check-layout` to pass before invoking `/implement-spec` in the schema's apply instruction.

- Make the AI Hero spec the `design` artifact at `openspec/changes/<id>/design.md`, and add `check-spec-coverage` so `design.md` lists every delta requirement by name.

- Add the `## OpenSpec coverage` section to the aihero `design.md` template so generated designs end with the coverage list.

- Make the grilling instruction require every contract section to be explicitly confirmed with the user or marked N/A — confirmed with user: <reason>, with no unconfirmed assumptions. The validate-grilling command checks only structure and literal template leftovers.

- Add a glossary-delta.md template to the aihero schema templates, modeled on delta specs, with ADDED, MODIFIED, REMOVED, and RENAMED Terms sections whose term blocks use the AI Hero glossary format. An ADDED term may name its target subheading with a Group: <subheading> line directly above the term. Point the grilling instruction at the template and at the AI Hero glossary format, and leave to the agent whether a term belongs in the glossary and updating bold cross-references after a rename.
- Tell the specs instruction that a new capability's spec needs a ## Purpose of at least 50 characters, which OpenSpec strict validation requires.

## Capabilities

### New Capabilities

- `schema-stages`: Custom `aihero` schema delivered via `presets/aihero.yaml` ordering `proposal → grilling → specs → to-spec → tickets` and `apply` with self-contained AI Hero and draft-PR-only overrides.

### Modified Capabilities

## Impact

- New `schemas/aihero/schema.yaml`, templates, updated `presets/aihero.yaml`, new `test/05-schema-stages.test.mjs`.

- Drop the Group: line from the glossary-delta.md template. Under ## ADDED Terms, terms use the AI Hero shape: directly under ## ADDED Terms when ungrouped, or under a ### <Subheading> there. The template says an ungrouped ADDED term is placed under ## Language, before the first subheading.
