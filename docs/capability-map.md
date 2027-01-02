> **Note:** This is the owner's original plan for the slices, preserved verbatim below. The as-built slices differ in places; see the [README](../README.md) and the [stack and merge order](https://github.com/shachr/openspec-aihero-integration/issues/39) for what was actually built.

# OpenSpec + AIHero Integration — Capability Map

## Overview

This document captures the agreed change set for integrating OpenSpec with AIHero, sliced into independently testable changes using Addy Osmani’s Phase 0 (Scope Check) from the spec-driven-development skill.

Each slice can ship and be verified without the later ones. Living-spec merge behavior, cross-repo epic coordination, and mid-change tool switches are out of scope for this change set.

## Capability Map

| ID | Change | Independently testable outcome | Depends on |
|----|--------|--------------------------------|------------|
| `openspec-aihero-setup` | Opinionated setup skill for the integration | A single skill (or command) installs/verifies AIHero skills, forces the local markdown issue tracker to the agreed path, links or copies the shared OpenSpec schemas, and writes any required project config. It fails clearly if a required setting is missing or overridden. | — |
| `change-folder-layout` | Force AIHero outputs inside the change folder | AIHero writes grilling-context, unnumbered ADRs, and glossary-delta only under `openspec/changes/<id>/` | `openspec-aihero-setup` |
| `grilling-context-artifact` | Persist grilling context as the input to `/to-spec` | A `grilling-context.md` exists and is the sole input that produces `spec.md` | `change-folder-layout` |
| `contract-grilling-rules` | Mandatory contract coverage in grilling | Grilling always asks explicit questions for API shape/SLA, event shape, and DB schema + rollout/migration; agent is not allowed to assume | `grilling-context-artifact` |
| `schema-stages` | Custom schema: proposal → grilling → specs → to-spec | Schema produces the artifacts in that order. The grilling stage is a single stage whose `instruction` overrides AIHero’s default paths and format: it writes `grilling-context.md`, a delta glossary (`glossary-delta.md`), and unnumbered ADRs under `adrs/*.md`. No separate glossary or ADR stages. | `grilling-context-artifact` |
| `golden-path-classification` | Proposal stage classifies and can switch schema | After the proposal is written, compare against available schemas’ `description` fields and switch `.openspec.yaml` if exactly one golden-path schema matches. Inform the user of the decision. | `schema-stages` |
| `change-set-support` | Create and link a change set when a proposal is too large | If no golden-path schema matches and the change is too large for a single change, create a change set under `openspec/changesets/<slug>`, create the smaller changes that reference it via `x-change-set: <slug>` in their `.openspec.yaml`, and archive/delete the original change. The default schema’s proposal `instruction` must explain what `x-change-set` means and when to set it. When all related changes are archived (checked at the end of the archive step for any related change), automatically move the change set to `openspec/changesets/archive/<slug>` | `golden-path-classification` |
| `dynamic-changeset-updates` | Change set stays editable until archived | The change set under `openspec/changesets/<slug>` can be updated (add, remove, reorder, or further split changes) at any time before it is archived. Updates are triggered by an explicit human or agent instruction, or by a short check at the end of the proposal stage of any related change. Both the change-set index and the affected changes’ `x-change-set` fields are kept in sync | `change-set-support` |
| `update-regrill` | Update path: augment grilling context, delete `spec.md`, re-run `/to-spec` | After `openspec-update-change`, a fresh `spec.md` is generated from the updated grilling context | `schema-stages` |
| `archive-promote` | Archive step promotes accepted ADRs + glossary delta to root | On archive, unnumbered ADRs are numbered and moved; glossary-delta is merged into root glossary | `change-folder-layout` |
| `review-gate` (historical; removed in slice 19) | Code review, OpenSpec verify, and retro after implementation | Stock AI Hero `code-review` runs and its findings are fixed, then `openspec-verify-change`, then `/retro`; the `review-gate` command was removed | — |
| `integration-evals` | Eval suite for the integration | Automated checks prove the slices above behave as specified (folder layout, grilling rules, update path, archive promote, code review and verify, golden-path classification and schema switch, change-set creation with `x-change-set`, dynamic change-set updates, and automatic change-set archive) | All above |

## Dependency / Build Order

1. `openspec-aihero-setup`
2. `change-folder-layout`
3. `grilling-context-artifact`
4. `contract-grilling-rules` and `schema-stages` (parallel after 3)
5. `golden-path-classification` and `archive-promote` (after their respective deps)
6. `change-set-support` (after golden-path-classification)
7. `dynamic-changeset-updates` (after change-set-support)
8. `update-regrill`
9. `review-gate` (parallel throughout; removed in slice 19 and replaced by code review → `openspec-verify-change` → retro)
10. `integration-evals` (last — it verifies the others)

## Notes

- **Setup skill**: `openspec-aihero-setup` is the single entry point that enforces the required AIHero configuration (local markdown issue tracker, skill presence) and OpenSpec schema availability. Repo owners run it instead of configuring the pieces by hand.
- **Evals** is its own slice so the integration pieces can ship first and be proven later.
- **Contract grilling rules** is a dedicated slice so the “always ask about API / event / DB + rollout” behavior is explicit, versioned, and testable instead of being an implicit agent instruction.
- **Grilling stage override**: The path and format override (delta glossary, unnumbered ADRs, no root writes) lives entirely in the grilling artifact’s `instruction` field in the custom schema. No wrapper skill or permanent AGENTS.md rule is required.
- **Golden-path classification**: Criteria live in each schema’s `description` field. At the end of the proposal stage the agent classifies against those descriptions and switches `.openspec.yaml` when exactly one match is clear. It informs the user of the decision.
- **Change-set support**: If no golden-path schema matches and the proposal is too large for a single change, the agent creates a change set under `openspec/changesets/<slug>`, creates the smaller changes that reference it via `x-change-set: <slug>` in their `.openspec.yaml`, and archives or deletes the original change. The default schema’s proposal `instruction` must teach the agent what `x-change-set` means and when to set it. When all related changes are archived (checked at the end of the archive step for any related change), the change set is automatically moved to `openspec/changesets/archive/<slug>`. The `x-` prefix avoids future collision with any core OpenSpec field.
- **Dynamic change-set updates**: The change set remains editable until it is archived. Updates (add, remove, reorder, or further split) are triggered by an explicit instruction or by a short check at the end of the proposal stage of any related change. Both the change-set index and the `x-change-set` fields stay in sync.
- Assumptions: each slice can ship and be verified independently; work stays inside one repository; AIHero’s `/to-spec` and implement path can be invoked once the files are in place.

## Out of Scope

- Living-spec merge behavior
- Cross-repo epic coordination
- Switching to a different coding tool mid-change
