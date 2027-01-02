## MODIFIED Requirements

### Requirement: Change-set instruction avoids duplicate metadata
The aihero proposal instruction for decomposing a change SHALL tell the agent to make sure each smaller change has x-change-set in .openspec.yaml, noting that changeset create normally sets it and that the agent must not add a second copy. Every `changeset create --replace-change` command shown in the aihero proposal instruction SHALL include `--plan <plan.json>`.

#### Scenario: Agent decomposes a change
- **WHEN** the agent reads the change-set decomposition instruction
- **THEN** it says changeset create normally sets x-change-set and warns against adding a second copy

#### Scenario: Agent copies a replace-change command
- **WHEN** the agent reads the proposal instruction, in either the split workflow or the explanation of x-change-set
- **THEN** every `changeset create --replace-change` command includes `--plan <plan.json>`

#### Scenario: Agent runs the replace-change command with a plan
- **WHEN** the agent runs the command from the x-change-set explanation with a plan giving each child a responsibility
- **THEN** the command creates the children

#### Scenario: Agent runs the replace-change command without a plan
- **WHEN** the agent runs that command but omits the plan
- **THEN** the command fails without creating a change set
