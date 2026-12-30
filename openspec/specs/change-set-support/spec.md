# change-set-support Specification

## Purpose

Decomposes oversized proposals into linked change sets under `openspec/changesets/<slug>` using `x-change-set` metadata and automatically archives completed change sets.

## Requirements

### Requirement: Proposal instruction documents Phase 0 Scope Check and x-change-set
The `aihero` schema's `proposal` `instruction` SHALL include Addy Osmani's Phase 0 Scope Check detection criteria and SHALL explain what `x-change-set` means and when to set it in `.openspec.yaml`.

#### Scenario: Proposal instruction contains Phase 0 criteria and x-change-set guidance
- **WHEN** inspecting `schemas/aihero/schema.yaml`
- **THEN** the `proposal` instruction names distinct capabilities with own consumers/data, separable acceptance-criteria clusters, replaceable capabilities, and explains `x-change-set: <slug>`

### Requirement: Change-set creation links child changes and replaces oversized change
`changeset.mjs create` SHALL create `openspec/changesets/<slug>/`, write `x-change-set: <slug>` to each child change's `.openspec.yaml`, and remove the original oversized change when `--replace-change` is provided.

#### Scenario: Creating a two-change set replaces the original change
- **WHEN** `changeset.mjs create --slug billing-v2 --changes auth,invoices --replace-change mega-change` runs
- **THEN** `openspec/changesets/billing-v2/` exists, both `auth` and `invoices` have `x-change-set: billing-v2` in `.openspec.yaml`, and `openspec/changes/mega-change` is removed

### Requirement: Completed change set auto-archives via lifecycle trigger
`changeset.mjs check-archive` (wired to `change.archive.completed` with `mode: auto`) SHALL move `openspec/changesets/<slug>` to `openspec/changesets/archive/<slug>` once all member changes are archived, and SHALL leave it active while any member remains unarchived.

#### Scenario: Change set archives only after final member is archived
- **WHEN** every member change in the change set has been archived
- **THEN** `check-archive` moves `openspec/changesets/<slug>` to `openspec/changesets/archive/<slug>`
