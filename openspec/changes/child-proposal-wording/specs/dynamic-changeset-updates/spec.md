## MODIFIED Requirements

### Requirement: aihero proposal and grilling instructions define the 7-step split workflow
The `aihero` schema's `proposal` and `grilling` instructions SHALL define the 7-step split workflow (Steps 0–6): confirm the split plan with the user, commit the original, create children with `changeset create` (or `changeset update --split` for flat nested splits), allocate all existing artifacts, verify with `changeset check-split`, never archive the original, and resume each child at its next stage. Step 4 of the `proposal` instruction SHALL tell the agent to write each child a vanilla proposal narrowed to its slice and SHALL state that the command does not create `proposal.md`.

#### Scenario: Proposal and grilling instructions include all split workflow steps
- **WHEN** `schemas/aihero/schema.yaml` is loaded
- **THEN** the `proposal` instruction contains Steps 0 through 6, `check-split`, `Never archive the original`, and `Nested splits are flat`, and the `grilling` instruction references the 7-step split workflow and `check-split`

#### Scenario: Agent reads Step 4 after a split
- **WHEN** the agent reads Step 4 of the split workflow in the `proposal` instruction
- **THEN** it says "Write each child a vanilla proposal narrowed to its slice (the command does not create proposal.md)." and does not say "Each child gets a vanilla proposal"

#### Scenario: Split creates children without proposals
- **WHEN** `changeset create --replace-change` splits a proposal-end change into children
- **THEN** each child folder contains `.openspec.yaml` and no `proposal.md`
