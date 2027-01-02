## MODIFIED Requirements

### Requirement: Review instructions run retro after verify
The aihero apply instruction and `verify-and-retro` lifecycle action SHALL say that once verify passes, the agent runs /retro on the current session, reading retro/SKILL.md directly if model invocation is disabled. Findings SHALL be written to openspec/changes/<id>/retro.md using the retro skeleton included inline in that same instruction. Findings SHALL be proposals only, with no harness, AGENTS.md, or skill edits in the feature change. Each finding the user approves SHALL become its own OpenSpec change.

#### Scenario: Agent reads the review gate instruction
- **WHEN** the aihero apply instruction or verify-and-retro lifecycle action is read
- **THEN** it tells the agent to run retro after verify and write proposals to retro.md

### Requirement: Retro template records sources and findings
The aihero apply instruction and `verify-and-retro` lifecycle action SHALL each say that retro.md starts with a short Sources read: line listing what the agent actually read. Each finding SHALL have a category from the retro skill, a severity, evidence from the session, and a proposed change, ordered by severity. Only applicable categories SHALL be listed. If nothing qualifies, the agent SHALL write a single "No findings: <reason>" line. Each of these two instructions SHALL contain exactly one identical inline skeleton with Sources read:, ## Findings, ### Finding 1, and the Category, Severity, Evidence, and Proposed change fields. Neither SHALL direct the agent to a separate schema template for retro.md. These contents SHALL remain agent judgment.

#### Scenario: Agent writes retro findings
- **WHEN** the agent writes retro.md using either aihero retro instruction
- **THEN** that instruction directs it to record sources first and to write ordered findings or a single No findings line

#### Scenario: Remote preset delivers the retro skeleton
- **WHEN** the agent reads apply instructions or verify-and-retro actions from a remote sha-pinned aihero preset
- **THEN** each of those instructions contains the complete retro skeleton exactly once
- **AND** neither refers to "the schema template retro.md"

#### Scenario: Nothing qualifies for a retro finding
- **WHEN** the agent writes retro.md and finds no issues
- **THEN** the instruction still tells it to write a single "No findings: <reason>" line instead of findings

#### Scenario: Finding remains a proposal
- **WHEN** the agent records a finding
- **THEN** the instructions say findings are proposals only and each approved finding becomes its own OpenSpec change

