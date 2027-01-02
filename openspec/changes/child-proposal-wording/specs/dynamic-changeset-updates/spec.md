## ADDED Requirements

### Requirement: Split workflow Step 4 tells the agent to write each child's proposal
Step 4 of the 7-step split workflow in the `aihero` schema's `proposal` instruction SHALL tell the agent to write each child a vanilla proposal narrowed to its slice and SHALL state that the split command does not create `proposal.md`, because `changeset create --replace-change` and `changeset update --split` create each child folder with only `.openspec.yaml`.

#### Scenario: Agent reads Step 4 after a split
- **WHEN** the agent reads Step 4 of the split workflow in the `proposal` instruction
- **THEN** it says "Write each child a vanilla proposal narrowed to its slice (the command does not create proposal.md)." and does not say "Each child gets a vanilla proposal"

#### Scenario: Split creates children without proposals
- **WHEN** `changeset create --replace-change` splits a proposal-end change into children
- **THEN** each child folder contains `.openspec.yaml` and no `proposal.md`
