## ADDED Requirements

### Requirement: aihero proposal and grilling instructions define the 7-step split workflow
The `aihero` schema's `proposal` and `grilling` instructions SHALL define the 7-step split workflow (Steps 0–6): confirm the split plan with the user, commit the original, create children with `changeset create` (or `changeset update --split` for flat nested splits), allocate all existing artifacts, verify with `changeset check-split`, never archive the original, and resume each child at its next stage.

#### Scenario: Proposal and grilling instructions include all split workflow steps
- **WHEN** `schemas/aihero/schema.yaml` is loaded
- **THEN** the `proposal` instruction contains Steps 0 through 6, `check-split`, `Never archive the original`, and `Nested splits are flat`, and the `grilling` instruction references the 7-step split workflow and `check-split`
