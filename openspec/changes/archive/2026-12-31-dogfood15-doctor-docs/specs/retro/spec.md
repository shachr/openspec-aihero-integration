## MODIFIED Requirements

### Requirement: Review instructions run retro after verify
The aihero apply instruction and `verify-and-retro` lifecycle action SHALL say that once verify passes, the agent runs /retro on the current session, reading retro/SKILL.md directly if model invocation is disabled. Findings SHALL be written to openspec/changes/<id>/retro.md from the schema template. Findings SHALL be proposals only, with no harness, AGENTS.md, or skill edits in the feature change. Each finding the user approves SHALL become its own OpenSpec change.

#### Scenario: Agent reads the review gate instruction
- **WHEN** the aihero apply instruction or verify-and-retro lifecycle action is read
- **THEN** it tells the agent to run retro after verify and write proposals to retro.md

### Requirement: Retro reads writing-for-agents directly when unavailable
The aihero apply instruction and `verify-and-retro` lifecycle action SHALL tell the agent to read writing-for-agents/SKILL.md directly when the writing-for-agents skill, called by step 1 of retro, cannot be invoked.

#### Scenario: writing-for-agents cannot be invoked
- **WHEN** the agent runs retro and cannot invoke writing-for-agents
- **THEN** the instruction tells the agent to read writing-for-agents/SKILL.md directly
